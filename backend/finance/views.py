from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum
from django.utils import timezone
from .models import Depense
from appointments.models import Appointment
from .serializers import DepenseSerializer

class DepenseListCreateView(generics.ListCreateAPIView):
    serializer_class = DepenseSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role == 'MEDECIN':
            return Depense.objects.filter(medecin=self.request.user)
        elif self.request.user.role == 'SECRETAIRE':
            return Depense.objects.filter(medecin=self.request.user.secretaire_profile.medecin_employeur.user)
        return Depense.objects.none()

    def perform_create(self, serializer):
        if self.request.user.role == 'MEDECIN':
            serializer.save(medecin=self.request.user)
        elif self.request.user.role == 'SECRETAIRE':
            serializer.save(medecin=self.request.user.secretaire_profile.medecin_employeur.user)

class DoctorFinanceStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'MEDECIN':
            return Response({"error": "Seul le médecin peut consulter les statistiques financières avancées."}, status=status.HTTP_403_FORBIDDEN)
            
        target_month = request.query_params.get('month', timezone.now().month)
        target_year = request.query_params.get('year', timezone.now().year)

        medecin = request.user

        # 1. Total Expenses
        depenses = Depense.objects.filter(
            medecin=medecin, 
            date_depense__month=target_month,
            date_depense__year=target_year
        )
        total_expenses = depenses.aggregate(total=Sum('montant'))['total'] or 0.00

        # 2. Total Income (Sum of montant_verse in that month from PaiementTranche)
        from .models import PaiementTranche
        tranches = PaiementTranche.objects.filter(
            appointment__medecin=medecin,
            date_versement__month=target_month,
            date_versement__year=target_year
        )
        total_income = tranches.aggregate(total=Sum('montant_verse'))['total'] or 0.00

        # 3. Total Outstanding Debts (Reste à payer for ALL time or just this month? Usually all time is better for debts)
        # But let's calculate the total outstanding debts globally for this doctor's patients
        all_appointments = Appointment.objects.filter(medecin=medecin, statut='TERMINE')
        total_outstanding_debts = sum(float(a.reste_a_payer) for a in all_appointments if float(a.reste_a_payer) > 0)

        # 4. Net Profit
        net_profit = float(total_income) - float(total_expenses)

        # 5. Income grouped by Treatment (Motif)
        # We find all appointments in that month that had payments, and group by motif.
        # For simplicity, if a tranche was paid in this month, we attribute that tranche's amount to the appointment's motif.
        motif_income = {}
        for tranche in tranches:
            motif = tranche.appointment.motif or 'Autre'
            motif_income[motif] = motif_income.get(motif, 0.00) + float(tranche.montant_verse)
            
        pie_chart_data = [{"name": k, "value": v} for k, v in motif_income.items()]

        # Provide a list of recent transactions for the dashboard
        recent_transactions = [
            {
                "id": t.id,
                "date": t.date_versement.strftime('%Y-%m-%d %H:%M'),
                "patient": f"{t.appointment.patient.nom} {t.appointment.patient.prenom}",
                "motif": t.appointment.motif,
                "montant": float(t.montant_verse)
            } for t in tranches.order_by('-date_versement')[:10]
        ]

        # And debts list
        debts_list = [
            {
                "id": a.id,
                "date": a.date_rdv.strftime('%Y-%m-%d'),
                "patient": f"{a.patient.nom} {a.patient.prenom}",
                "motif": a.motif,
                "total": float(a.montant_total),
                "reste": float(a.reste_a_payer)
            } for a in all_appointments if float(a.reste_a_payer) > 0
        ]

        return Response({
            "total_income": float(total_income),
            "total_expenses": float(total_expenses),
            "total_outstanding_debts": total_outstanding_debts,
            "net_profit": net_profit,
            "pie_chart_data": pie_chart_data,
            "recent_transactions": recent_transactions,
            "debts_list": debts_list,
            "depenses_list": [
                {
                    "id": d.id,
                    "titre": d.titre,
                    "categorie": d.categorie,
                    "montant": float(d.montant),
                    "date": d.date_depense.strftime('%Y-%m-%d')
                } for d in depenses.order_by('-date_depense')
            ]
        }, status=status.HTTP_200_OK)
