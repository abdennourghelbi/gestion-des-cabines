import os

views_path = "backend/appointments/views.py"
urls_path = "backend/appointments/urls.py"

public_views_code = """
# === PUBLIC API FOR PATIENT PORTAL ===
from rest_framework.permissions import AllowAny

class PublicAvailabilityView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        date_str = request.query_params.get('date')
        if not date_str:
            return Response({"error": "Date requise"}, status=status.HTTP_400_BAD_REQUEST)
            
        all_slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30"]
        booked_appointments = Appointment.objects.filter(
            date_rdv=date_str
        ).exclude(statut='ANNULE').values_list('heure_rdv', flat=True)
        
        booked_slots = [t.strftime('%H:%M') for t in booked_appointments if t]
        available_slots = [slot for slot in all_slots if slot not in booked_slots]
        
        return Response({"available_slots": available_slots}, status=status.HTTP_200_OK)

class PublicCreateRendezVousView(APIView):
    permission_classes = [AllowAny]
    
    def post(self, request):
        # Allow anyone to book. We assign to the first doctor as a default for this public portal.
        from users.models import CustomUser
        medecin = CustomUser.objects.filter(role='MEDECIN').first()
        if not medecin:
            return Response({"error": "Aucun médecin disponible"}, status=status.HTTP_400_BAD_REQUEST)
            
        data = request.data.copy()
        patient_data = data.pop('patient_data', {})
        
        # Create or update patient
        patient, _ = Patient.objects.get_or_create(
            telephone=patient_data.get('telephone'),
            defaults={
                'nom': patient_data.get('nom'),
                'prenom': patient_data.get('prenom'),
                'date_naissance': patient_data.get('date_naissance'),
                'genre': patient_data.get('genre'),
                'taille': patient_data.get('taille'),
                'poids': patient_data.get('poids'),
            }
        )
        
        # Create appointment
        rdv = Appointment.objects.create(
            patient=patient,
            medecin=medecin,
            date_rdv=data.get('date_rdv'),
            heure_rdv=data.get('heure_rdv'),
            motif=data.get('motif'),
            statut='EN_ATTENTE'
        )
        return Response({"id": rdv.id, "message": "Rendez-vous créé"}, status=status.HTTP_201_CREATED)

class PublicLiveQueueView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        today = timezone.now().date()
        queue_items = LiveQueue.objects.filter(
            jour=today,
            appointment__statut__in=['EN_ATTENTE', 'PRESENT', 'EN_CONSULT']
        ).select_related('appointment__patient').order_by('appointment__heure_rdv')
        
        data = []
        for q in queue_items:
            data.append({
                "id": q.appointment.id,
                "numero_passage": q.numero_passage,
                "patient": f"{q.appointment.patient.nom} {q.appointment.patient.prenom}",
                "heure_rdv": q.appointment.heure_rdv.strftime('%H:%M') if q.appointment.heure_rdv else "",
                "statut": q.appointment.statut
            })
        return Response(data, status=status.HTTP_200_OK)

class PublicTrackerView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        queue = LiveQueue.objects.filter(appointment=rdv).first()
        return Response({
            "id": rdv.id,
            "patient": f"{rdv.patient.nom} {rdv.patient.prenom}",
            "statut": rdv.statut,
            "numero_passage": queue.numero_passage if queue else 0,
            "heure_rdv": rdv.heure_rdv.strftime('%H:%M') if rdv.heure_rdv else "",
            "date_rdv": str(rdv.date_rdv)
        }, status=status.HTTP_200_OK)
        
    def patch(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        if 'heure_rdv' in request.data:
            rdv.heure_rdv = request.data['heure_rdv']
        if 'date_rdv' in request.data:
            rdv.date_rdv = request.data['date_rdv']
        rdv.save()
        return Response({"message": "Rendez-vous modifié"}, status=status.HTTP_200_OK)
        
    def delete(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        rdv.statut = 'ANNULE'
        rdv.save()
        return Response({"message": "Rendez-vous annulé"}, status=status.HTTP_200_OK)
"""

with open(views_path, "a", encoding="utf-8") as f:
    f.write(public_views_code)

urls_code = """
    # Public APIs
    path('public/availability/', PublicAvailabilityView.as_view(), name='public-availability'),
    path('public/create/', PublicCreateRendezVousView.as_view(), name='public-create'),
    path('public/live-queue/', PublicLiveQueueView.as_view(), name='public-live-queue'),
    path('public/tracker/<int:pk>/', PublicTrackerView.as_view(), name='public-tracker'),
]
"""

with open(urls_path, "r", encoding="utf-8") as f:
    content = f.read()

content = content.replace("]", urls_code)
content = content.replace("from .views import (", "from .views import (\\n    PublicAvailabilityView, PublicCreateRendezVousView, PublicLiveQueueView, PublicTrackerView,")

with open(urls_path, "w", encoding="utf-8") as f:
    f.write(content)
