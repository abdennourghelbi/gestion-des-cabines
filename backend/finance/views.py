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
            return Depense.objects.filter(
                medecin=user.secretaire_profile.medecin_employeur.user
            )
        return Depense.objects.none()

    def perform_create(self, serializer):
        user = self.request.user
        if user.role == 'MEDECIN':
            serializer.save(medecin=user)
        elif user.role == 'SECRETAIRE':
            serializer.save(
                medecin=user.secretaire_profile.medecin_employeur.user
            )


class FinanceStatsView(APIView):
    """
    GET /api/finance/stats/
    * Doctors   → full financial overview
    * Secretaries → minimal payload (today's cash & today's transactions)
    Always returns HTTP 200.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timezone.timedelta(days=1)

        # -------------------------------------------------------------
        # 1️⃣  SECRETARY – safe minimal payload
        # -------------------------------------------------------------
        if user.role != 'MEDECIN':
            # Find the doctor the secretary works for (if any)
            doctor_user = getattr(user, 'secretaire_profile', None)
            if doctor_user is None:
                # No linked doctor → empty safe payload
                return Response(
                    {"recette_aujourdhui": 0, "transactions": []},
                    status=status.HTTP_200_OK,
                )
            doctor = doctor_user.medecin_employeur.user

            tranches_today = PaiementTranche.objects.filter(
                appointment__medecin=doctor,
                date_versement__gte=today_start,
                date_versement__lt=today_end,
            )
            recette_aujourdhui = (
                tranches_today.aggregate(total=Sum('montant_verse'))['total'] or 0.00
            )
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
        # 2️⃣  DOCTOR – full financial overview (unchanged logic)
        # -------------------------------------------------------------
        target_month = request.query_params.get('month', now.month)
        target_year = request.query_params.get('year', now.year)
        medecin = user

        # 1️⃣ Total Expenses (current month)
        depenses = Depense.objects.filter(
            medecin=medecin,
            date_depense__month=target_month,
            date_depense__year=target_year,
        )
        total_expenses = depenses.aggregate(total=Sum('montant'))['total'] or 0.00

        # 2️⃣ Total Income (current month)
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__month=target_month,
            date_versement__year=target_year,
        )
        total_income = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 3️⃣ Total outstanding debts
        total_outstanding_debts = (
            Appointment.objects.filter(
                medecin=medecin,
                statut='TERMINE',
            )
            .annotate(reste=F('montant_total') - F('montant_paye'))
            .filter(reste__gt=0)
            .aggregate(total_debts=Sum('reste'))['total_debts']
            or 0.00
        )

        # 4️⃣ Net profit
        net_profit = float(total_income) - float(total_expenses)

        # 5️⃣ Income grouped by treatment (motif)
        motif_income = {}
        for tranche in tranches:
            motif = tranche.appointment.motif or 'Autre'
            motif_income[motif] = motif_income.get(motif, 0.00) + float(
                tranche.montant_verse
            )
        pie_chart_data = [{"name": k, "value": v} for k, v in motif_income.items()]

        # 6️⃣ Recent transactions (last 10)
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

        # 7️⃣ Debt list (last 20)
        all_appointments = Appointment.objects.filter(
            medecin=medecin, statut='TERMINE'
        )
        debts_list = [
            {
                "id": a.id,
                "date": a.date_rdv.strftime('%Y-%m-%d'),
                "patient": f"{a.patient.nom} {a.patient.prenom}",
                "motif": a.motif,
                "total": float(a.montant_total),
                "reste": float(a.reste_a_payer),
            }
            for a in all_appointments
            if float(a.reste_a_payer) > 0
        ][:20]

        # 8️⃣ Expenses list (ordered)
        depenses_list = [
            {
                "id": d.id,
                "titre": d.titre,
                "categorie": d.categorie,
                "montant": float(d.montant),
                "date": d.date_depense.strftime('%Y-%m-%d'),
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