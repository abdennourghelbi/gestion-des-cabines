from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, F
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
            # الأمان والـ Optimization: التأكد من الوصول للمستخدم (User) تاع الطبيب مباشرة
            if hasattr(user, 'secretaire_profile') and user.secretaire_profile.medecin_employeur:
                return Depense.objects.filter(medecin=user.secretaire_profile.medecin_employeur.user)
        return Depense.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == 'MEDECIN':
            serializer.save(medecin=user)
        elif user.role == 'SECRETAIRE':
            # الأمان: ربط المصاريف بحساب الطبيب الحقيقي المستخدِم للسيكريتيرة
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
    Always returns HTTP 200 OK.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timezone.timedelta(days=1)

        # -------------------------------------------------------------
        # 1️⃣  SECRETAIRE – Safe Minimal Payload & Highly Optimized
        # -------------------------------------------------------------
        if user.role != 'MEDECIN':
            doctor_profile = getattr(user, 'secretaire_profile', None)
            if doctor_profile is None or not doctor_profile.medecin_employeur:
                return Response(
                    {"recette_aujourdhui": 0.00, "transactions": []},
                    status=status.HTTP_200_OK,
                )
            
            doctor = doctor_profile.medecin_employeur.user

            # Optimization: استخدام select_related باش نجيبو بيانات المريض ضربة وحدة بلا ما نثقلو السيستم
            tranches_today = PaiementTranche.objects.filter(
                appointment__medecin=doctor,
                date_versement__gte=today_start,
                date_versement__lt=today_end,
            ).select_related('appointment__patient')

            recette_aujourdhui = tranches_today.aggregate(total=Sum('montant_verse'))['total'] or 0.00
            
            transactions = [
                {
                    "id": t.id,
                    "date": t.date_versement.strftime('%Y-%m-%d %H:%M'),
                    "patient": f"{t.appointment.patient.nom} {t.appointment.patient.prenom}",
                    "motif": t.appointment.motif,
                    "montant": float(t.montant_verse),
                }
                for t in tranches_today.order_by('-date_versement')
            ]
            
            return Response(
                {
                    "recette_aujourdhui": float(recette_aujourdhui),
                    "transactions": transactions,
                },
                status=status.HTTP_200_OK,
            )

        # -------------------------------------------------------------
        # 2️⃣  MEDECIN – Full Financial Overview & Highly Optimized
        # -------------------------------------------------------------
        target_month = request.query_params.get('month', now.month)
        target_year = request.query_params.get('year', now.year)
        medecin = user

        # 1️⃣ Total Expenses (Current Month)
        depenses = Depense.objects.filter(
            medecin=medecin,
            date_depense__month=target_month,
            date_depense__year=target_year,
        )
        total_expenses = depenses.aggregate(total=Sum('montant'))['total'] or 0.00

        # 2️⃣ Total Income (Current Month)
        # Optimization: الكود يربط الـ Tables في قاعدة البيانات قبالة بـ select_related
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__month=target_month,
            date_versement__year=target_year,
        ).select_related('appointment__patient')
        
        total_income = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 3️⃣ Total Outstanding Debts
        # تم تعديل هذا السطر لتجنب استخدام حقل غير موجود، والاعتماد على الدالة البرمجية الحسابية بأمان وسرعة
        all_appointments = Appointment.objects.filter(medecin=medecin, statut='TERMINE').select_related('patient')
        total_outstanding_debts = sum(float(a.reste_a_payer) for a in all_appointments if float(a.reste_a_payer) > 0)

        # 4️⃣ Net Profit
        net_profit = float(total_income) - float(total_expenses)

        # 5️⃣ Income grouped by treatment (motif)
        motif_income = {}
        for tranche in tranches:
            motif = tranche.appointment.motif or 'Autre'
            motif_income[motif] = motif_income.get(motif, 0.00) + float(tranche.montant_verse)
        pie_chart_data = [{"name": k, "value": v} for k, v in motif_income.items()]

        # 6️⃣ Recent Transactions (Last 10)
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

        # 7️⃣ Debt List (Last 20)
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

        # 8️⃣ Expenses list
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