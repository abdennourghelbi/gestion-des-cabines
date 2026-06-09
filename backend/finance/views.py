from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, F, Q
from django.utils import timezone
from .models import Depense, PaiementTranche
from appointments.models import Appointment
from .serializers import DepenseSerializer

class DepenseListCreateView(generics.ListCreateAPIView):
    serializer_class = DepenseSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'MEDECIN':
            return Depense.objects.filter(medecin=user)
        elif user.role == 'SECRETAIRE':
            if hasattr(user, 'secretaire_profile') and user.secretaire_profile.medecin_employeur:
                return Depense.objects.filter(medecin=user.secretaire_profile.medecin_employeur.user)
        return Depense.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == 'MEDECIN':
            serializer.save(medecin=user)
        elif user.role == 'SECRETAIRE':
            if hasattr(user, 'secretaire_profile') and user.secretaire_profile.medecin_employeur:
                serializer.save(medecin=user.secretaire_profile.medecin_employeur.user)
            else:
                from rest_framework.exceptions import ValidationError
                raise ValidationError("Vous devez être lié à un médecin pour créer une dépense.")

class FinanceStatsView(APIView):
    """
    GET /api/finance/stats/
    * DOCTORS      → Full financial dashboard overview
    * SECRETARIES  → Safe mini-payload (Today's Caisse total & Today's transactions history)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timezone.timedelta(days=1)

        # -------------------------------------------------------------
        # 1️⃣ SECRETAIRE – لوحة التحكم المالية الخاصة بالسيكريتيرة (محدثة)
        # -------------------------------------------------------------
        if user.role != 'MEDECIN':
            doctor_profile = getattr(user, 'secretaire_profile', None)
            if doctor_profile is None or not doctor_profile.medecin_employeur:
                return Response(
                    {"recette_aujourdhui": 0.00, "transactions": []},
                    status=status.HTTP_200_OK,
                )
            
            doctor = doctor_profile.medecin_employeur.user

            # أ) حساب مداخيل الصندوق الحقيقية لليوم (الدراهم لي قبضتهم السيكريتيرة اليوم فعلياً)
            tranches_today = PaiementTranche.objects.filter(
                appointment__medecin=doctor,
                date_versement__gte=today_start,
                date_versement__lt=today_end,
            ).select_related('appointment__patient')

            recette_aujourdhui = tranches_today.aggregate(total=Sum('montant_verse'))['total'] or 0.00

            # ب) جلب المواعيد التي أنشئت أو تم إنهاؤها اليوم وتحتاج لمتابعة الدفع
            # نأخذ أي موعد حالته TERMINE وجرى اليوم، أو أي موعد تم دفع شريحة منه اليوم
            appointments_today = Appointment.objects.filter(
                medecin=doctor,
                date_rdv=today_start.date(),
                statut='TERMINE'
            ).select_related('patient').distinct()

            # جـ) بناء السجل (Transactions) يدمج الحالتين:
            # يظهر للسيكريتيرة إجمالي ما طلبه الطبيب، كم دُفع، وكم متبقي في ذمة المريض حالياً
            transactions = []
            
            # نمر على مواعيد اليوم المنتهية أولاً لتظهر مباشرة في اللوحة
            for appt in appointments_today:
                transactions.append({
                    "id_rdv": appt.id, # نرسل معرف الموعد ليسهل عليها الضغط على زر "دفع"
                    "date": appt.heure_rdv.strftime('%H:%M') if hasattr(appt.heure_rdv, 'strftime') else str(appt.heure_rdv),
                    "patient": f"{appt.patient.nom.upper()} {appt.patient.prenom}",
                    "motif": appt.motif or "Consultation",
                    "montant_total": float(appt.montant_total),
                    "montant_paye": float(appt.montant_paye),   # الخانة المحسوبة في الـ Property
                    "reste_a_payer": float(appt.reste_a_payer), # كم مازال يسالو (لو 0 تعني خلاص)
                    "statut_paiement": "PAYE" if appt.reste_a_payer <= 0 else "EN_ATTENTE"
                })

            return Response(
                {
                    "recette_aujourdhui": float(recette_aujourdhui),
                    "transactions": transactions, # مصفوفة المعاملات الجاهزة للفرونت إند
                },
                status=status.HTTP_200_OK,
            )

        # -------------------------------------------------------------
        # 2️⃣ MEDECIN – لوحة التحكم الكاملة للطبيب
        # -------------------------------------------------------------
        target_month = request.query_params.get('month', now.month)
        target_year = request.query_params.get('year', now.year)
        medecin = user

        # 1️⃣ إجمالي المصاريف للشهر المحدد
        depenses = Depense.objects.filter(
            medecin=medecin,
            date_depense__month=target_month,
            date_depense__year=target_year,
        )
        total_expenses = depenses.aggregate(total=Sum('montant'))['total'] or 0.00

        # 2️⃣ إجمالي المداخيل المقبوضة فعلياً للشهر المحدد
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__month=target_month,
            date_versement__year=target_year,
        ).select_related('appointment__patient')
        
        total_income = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 3️⃣ إجمالي الديون المستحقة عند المرضى (كل المواعيد المنتهية المتبقي منها دين)
        all_appointments = Appointment.objects.filter(medecin=medecin, statut='TERMINE').select_related('patient')
        total_outstanding_debts = sum(float(a.reste_a_payer) for a in all_appointments if float(a.reste_a_payer) > 0)

        # 4️⃣ صافي الأرباح
        net_profit = float(total_income) - float(total_expenses)

        # 5️⃣ توزيع المداخيل حسب نوع الفحص (Motif) لإحصائيات الدائرة البيانية
        motif_income = {}
        for tranche in tranches:
            motif = tranche.appointment.motif or 'Autre'
            motif_income[motif] = motif_income.get(motif, 0.00) + float(tranche.montant_verse)
        pie_chart_data = [{"name": k, "value": v} for k, v in motif_income.items()]

        # 6️⃣ آخر 10 معاملات مالية حقيقية مقبوضة
        recent_transactions = [
            {
                "id": t.id,
                "date": t.date_versement.strftime('%Y-%m-%d %H:%M'),
                "patient": f"{t.appointment.patient.nom} {t.appointment.patient.prenom}",
                "motif": t.appointment.motif,
                "montant": float(t.montant_verse),
            }
            for t in tranches.order_by('-date_versement')[:10]
        ]

        # 7️⃣ قائمة الديون (آخر 20 مريض لم يكمل الدفع)
        debts_list = [
            {
                "id": a.id,
                "date": a.date_rdv.strftime('%Y-%m-%d') if hasattr(a.date_rdv, 'strftime') else str(a.date_rdv),
                "patient": f"{a.patient.nom} {a.patient.prenom}",
                "motif": a.motif,
                "total": float(a.montant_total),
                "reste": float(a.reste_a_payer),
            }
            for a in all_appointments if float(a.reste_a_payer) > 0
        ][:20]

        # 8️⃣ قائمة المصاريف للشهر المحدد
        depenses_list = [
            {
                "id": d.id,
                "titre": d.titre,
                "categorie": d.categorie,
                "montant": float(d.montant),
                "date": d.date_depense.strftime('%Y-%m-%d') if hasattr(d.date_depense, 'strftime') else str(d.date_depense),
            }
            for d in depenses.order_by('-date_depense')
        ]

        return Response(
            {
                "total_income": float(total_income),
                "total_expenses": float(total_expenses),
                "total_outstanding_debts": float(total_outstanding_debts),
                "net_profit": net_profit,
                "pie_chart_data": pie_chart_data,
                "recent_transactions": recent_transactions,
                "debts_list": debts_list,
                "depenses_list": depenses_list,
            },
            status=status.HTTP_200_OK,
        )