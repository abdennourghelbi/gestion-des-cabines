from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, F, Q
from django.utils import timezone
from .models import Depense, PaiementTranche
from appointments.models import Appointment
from .serializers import DepenseSerializer
import calendar as cal_module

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
                    {"recette_aujourdhui": 0.00, "transactions": [], "a_payer": []},
                    status=status.HTTP_200_OK,
                )
            
            doctor = doctor_profile.medecin_employeur.user

            # أ) حساب مداخيل الصندوق الحقيقية لليوم (الدراهم لي قبضتهم السيكريتيرة اليوم فعلياً)
            tranches_today = PaiementTranche.objects.filter(
                appointment__medecin=doctor,
                date_versement__gte=today_start,
                date_versement__lt=today_end,
            )
            recette_aujourdhui = tranches_today.aggregate(total=Sum('montant_verse'))['total'] or 0.00

            # ب) جلب جميع المعاملات المالية (كل التاريخ) بالتفصيل
            all_tranches = PaiementTranche.objects.filter(
                appointment__medecin=doctor,
            ).select_related('appointment__patient', 'appointment__medecin').order_by('-date_versement')

            transactions = []
            for tranche in all_tranches:
                transactions.append({
                    "id": tranche.id,
                    "date": tranche.date_versement.strftime('%d/%m/%Y %H:%M'),
                    "date_iso": tranche.date_versement.strftime('%Y-%m-%d'),
                    "patient": f"{tranche.appointment.patient.nom.upper()} {tranche.appointment.patient.prenom}",
                    "doctor": f"Dr. {tranche.appointment.medecin.last_name} {tranche.appointment.medecin.first_name}",
                    "consultation_date": tranche.appointment.date_rdv.strftime('%d/%m/%Y'),
                    "motif": tranche.appointment.motif or "Consultation",
                    "prix": float(tranche.appointment.montant_total),
                    "montant_verse": float(tranche.montant_verse),
                    "payment_method": tranche.payment_method,
                    "payment_method_display": tranche.get_payment_method_display(),
                })

            # جـ) جلب قائمة الفواتير غير المدفوعة حالياً (Pending Payment)
            a_payer = []
            pending_appointments = Appointment.objects.filter(
                medecin=doctor,
                statut='PENDING_PAYMENT'
            ).select_related('patient', 'medecin').annotate(
                total_paye=Sum('paiement_tranches__montant_verse')
            )
            
            for appt in pending_appointments:
                paye = float(appt.total_paye or 0.00)
                reste = float(appt.montant_total) - paye
                a_payer.append({
                    "id": appt.id,
                    "date": appt.date_rdv.strftime('%d/%m/%Y'),
                    "heure": appt.heure_rdv.strftime('%H:%M') if hasattr(appt.heure_rdv, 'strftime') else str(appt.heure_rdv),
                    "patient": f"{appt.patient.nom.upper()} {appt.patient.prenom}",
                    "doctor": f"Dr. {appt.medecin.last_name} {appt.medecin.first_name}",
                    "motif": appt.motif or "Consultation",
                    "montant_total": float(appt.montant_total),
                    "montant_paye": paye,
                    "reste_a_payer": reste,
                })

            return Response(
                {
                    "recette_aujourdhui": float(recette_aujourdhui),
                    "transactions": transactions,
                    "a_payer": a_payer,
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

        # 2️⃣ إجمالي المداخيل المقبوضة فعلياً للشهر المحدد (Monthly revenue)
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__month=target_month,
            date_versement__year=target_year,
        ).select_related('appointment__patient')
        
        total_income = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 3️⃣ حساب مداخيل اليوم (Today's revenue)
        tranches_today_all = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__gte=today_start,
            date_versement__lt=today_end,
        )
        today_revenue = tranches_today_all.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 4️⃣ إجمالي الديون المستحقة عند المرضى (كل المواعيد في أي حالة دفع متبقي منها دين)
        all_appointments = Appointment.objects.filter(
            medecin=medecin,
            statut__in=['TERMINE', 'PENDING_PAYMENT', 'PAID', 'ARCHIVED']
        ).select_related('patient').annotate(
            total_paye=Sum('paiement_tranches__montant_verse')
        )
        total_outstanding_debts = 0.00
        for a in all_appointments:
            paye = float(a.total_paye or 0.00)
            reste = float(a.montant_total) - paye
            if reste > 0:
                total_outstanding_debts += reste

        # 5️⃣ صافي الأرباح
        net_profit = float(total_income) - float(total_expenses)

        # 6️⃣ توزيع المداخيل حسب نوع الفحص (Motif) لإحصائيات الدائرة البيانية
        motif_income = {}
        for tranche in tranches:
            motif = tranche.appointment.motif or 'Autre'
            motif_income[motif] = motif_income.get(motif, 0.00) + float(tranche.montant_verse)
        pie_chart_data = [{"name": k, "value": v} for k, v in motif_income.items()]

        # 7️⃣ آخر 10 معاملات مالية حقيقية مقبوضة
        recent_transactions = [
            {
                "id": t.id,
                "date": t.date_versement.strftime('%Y-%m-%d %H:%M'),
                "patient": f"{t.appointment.patient.nom} {t.appointment.patient.prenom}",
                "motif": t.appointment.motif,
                "montant": float(t.montant_verse),
                "payment_method": t.payment_method,
            }
            for t in tranches.order_by('-date_versement')[:10]
        ]

        # 8️⃣ قائمة الديون (آخر 20 مريض لم يكمل الدفع)
        debts_list = []
        for a in all_appointments:
            paye = float(a.total_paye or 0.00)
            reste = float(a.montant_total) - paye
            if reste > 0:
                debts_list.append({
                    "id": a.id,
                    "date": a.date_rdv.strftime('%Y-%m-%d') if hasattr(a.date_rdv, 'strftime') else str(a.date_rdv),
                    "patient": f"{a.patient.nom} {a.patient.prenom}",
                    "motif": a.motif,
                    "total": float(a.montant_total),
                    "reste": reste,
                })
        debts_list = debts_list[:20]

        # 9️⃣ قائمة المصاريف للشهر المحدد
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

        # 🔟 إحصائيات لوحة التحكم الإضافية
        paid_consultations_count = Appointment.objects.filter(
            medecin=medecin,
            date_rdv__month=target_month,
            date_rdv__year=target_year,
            statut__in=['PAID', 'ARCHIVED']
        ).count()

        unpaid_consultations_count = Appointment.objects.filter(
            medecin=medecin,
            date_rdv__month=target_month,
            date_rdv__year=target_year,
            statut='PENDING_PAYMENT'
        ).count()

        pending_payments_count = Appointment.objects.filter(
            medecin=medecin,
            statut='PENDING_PAYMENT'
        ).count()

        # 1️⃣1️⃣ إجمالي المداخيل السنوية
        yearly_tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__year=target_year,
        )
        yearly_revenue = yearly_tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        yearly_expenses_qs = Depense.objects.filter(
            medecin=medecin,
            date_depense__year=target_year,
        )
        yearly_expenses = yearly_expenses_qs.aggregate(total=Sum('montant'))['total'] or 0.00

        # 1️⃣2️⃣ بيانات الرسوم البيانية الشهرية (12 شهر من السنة المحددة)
        monthly_chart_data = []
        for m in range(1, 13):
            month_name = cal_module.month_abbr[m]
            m_income = PaiementTranche.objects.filter(
                appointment__medecin=medecin,
                date_versement__year=target_year,
                date_versement__month=m,
            ).aggregate(total=Sum('montant_verse'))['total'] or 0.00

            m_expense = Depense.objects.filter(
                medecin=medecin,
                date_depense__year=target_year,
                date_depense__month=m,
            ).aggregate(total=Sum('montant'))['total'] or 0.00

            monthly_chart_data.append({
                'month': month_name,
                'Revenus': float(m_income),
                'Dépenses': float(m_expense),
                'Bénéfice': float(m_income) - float(m_expense),
            })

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
                "today_revenue": float(today_revenue),
                "monthly_revenue": float(total_income),
                "yearly_revenue": float(yearly_revenue),
                "yearly_expenses": float(yearly_expenses),
                "paid_consultations": paid_consultations_count,
                "unpaid_consultations": unpaid_consultations_count,
                "pending_payments": pending_payments_count,
                "monthly_chart_data": monthly_chart_data,
            },
            status=status.HTTP_200_OK,
        )


class FinanceReportView(APIView):
    """
    GET /api/finance/report/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD
    Returns a financial summary and detailed transactions for the requested period (MEDECIN only).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role != 'MEDECIN':
            return Response({'detail': 'Accès interdit.'}, status=status.HTTP_403_FORBIDDEN)

        date_from_str = request.query_params.get('date_from')
        date_to_str   = request.query_params.get('date_to')

        if not date_from_str or not date_to_str:
            return Response({'detail': 'Les paramètres date_from et date_to sont requis.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            from datetime import date as date_cls, datetime
            date_from = datetime.strptime(date_from_str, '%Y-%m-%d').date()
            date_to   = datetime.strptime(date_to_str,   '%Y-%m-%d').date()
        except ValueError:
            return Response({'detail': 'Format de date invalide. Utiliser YYYY-MM-DD.'}, status=status.HTTP_400_BAD_REQUEST)

        if date_from > date_to:
            return Response({'detail': 'date_from doit être antérieure à date_to.'}, status=status.HTTP_400_BAD_REQUEST)

        # Revenue = sum of PaiementTranche versements in the period
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=user,
            date_versement__date__gte=date_from,
            date_versement__date__lte=date_to,
        )
        total_revenue = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # Expenses = sum of Depense in the period
        depenses = Depense.objects.filter(
            medecin=user,
            date_depense__gte=date_from,
            date_depense__lte=date_to,
        )
        total_expenses = depenses.aggregate(total=Sum('montant'))['total'] or 0.00

        # Consultations = appointments terminated/paid/archived/pending in the period
        appointments_in_period = Appointment.objects.filter(
            medecin=user,
            date_rdv__gte=date_from,
            date_rdv__lte=date_to,
            statut__in=['TERMINE', 'PENDING_PAYMENT', 'PAID', 'ARCHIVED'],
        ).annotate(
            total_paye=Sum('paiement_tranches__montant_verse')
        )
        consultations_count = appointments_in_period.count()

        # Payments = number of individual PaiementTranche records in the period
        payments_count = tranches.count()

        # Outstanding debts of appointments in the period
        total_outstanding_debts = 0.00
        for a in appointments_in_period:
            paye = float(a.total_paye or 0.00)
            reste = float(a.montant_total) - paye
            if reste > 0:
                total_outstanding_debts += reste

        # Fetch all appointments in the period or with payments in the period for detailed list
        detailed_appointments = Appointment.objects.filter(
            medecin=user
        ).filter(
            Q(date_rdv__gte=date_from, date_rdv__lte=date_to) |
            Q(paiement_tranches__date_versement__date__gte=date_from, paiement_tranches__date_versement__date__lte=date_to)
        ).distinct().select_related('patient', 'secretaire').annotate(
            total_paye=Sum('paiement_tranches__montant_verse')
        ).prefetch_related('paiement_tranches')

        details = []
        for appt in detailed_appointments:
            # Determine payment status
            fee = float(appt.montant_total)
            paid = float(appt.total_paye or 0.00)
            debt = fee - paid

            if debt <= 0 and fee > 0:
                status_str = "Paid"
            elif paid > 0 and debt > 0:
                status_str = "Partially Paid"
            else:
                status_str = "Unpaid"

            # Get latest payment date efficiently using prefetch_related cache
            tranches_list = list(appt.paiement_tranches.all())
            tranches_list.sort(key=lambda t: t.date_versement, reverse=True)
            latest_tranche = tranches_list[0] if tranches_list else None
            payment_date_str = latest_tranche.date_versement.strftime('%Y-%m-%d') if latest_tranche else '-'

            secretary_name = f"{appt.secretaire.first_name} {appt.secretaire.last_name}".strip() if appt.secretaire else '-'
            if not secretary_name or secretary_name == '-':
                secretary_name = appt.secretaire.username if appt.secretaire else '-'

            details.append({
                'patient_name': f"{appt.patient.nom.upper()} {appt.patient.prenom}",
                'consultation_date': appt.date_rdv.strftime('%Y-%m-%d') if hasattr(appt.date_rdv, 'strftime') else str(appt.date_rdv),
                'consultation_motif': appt.motif or 'Consultation',
                'doctor_fee': fee,
                'amount_paid': paid,
                'remaining_debt': debt,
                'payment_status': status_str,
                'payment_date': payment_date_str,
                'secretary_name': secretary_name,
            })

        net_profit = float(total_revenue) - float(total_expenses)

        return Response({
            'date_from':               date_from_str,
            'date_to':                 date_to_str,
            'total_revenue':           float(total_revenue),
            'total_expenses':          float(total_expenses),
            'net_profit':              net_profit,
            'consultations_count':     consultations_count,
            'payments_count':          payments_count,
            'total_outstanding_debts': total_outstanding_debts,
            'details':                 details,
        }, status=status.HTTP_200_OK)