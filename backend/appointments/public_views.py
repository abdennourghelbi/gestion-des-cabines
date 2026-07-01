from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from django.db.models import F
from django.utils import timezone
from django.shortcuts import get_object_or_404
from .models import Appointment, LiveQueue, Patient
from .serializers import AppointmentSerializer
from users.models import User
import datetime

class PublicAvailabilityView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        date_str = request.query_params.get('date')
        if not date_str:
            return Response({"error": "La date est requise."}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            date_obj = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({"error": "Format de date invalide (YYYY-MM-DD)."}, status=status.HTTP_400_BAD_REQUEST)

        # Get the single doctor
        medecin = User.objects.filter(role='MEDECIN').first()
        if not medecin:
            return Response({"error": "Aucun médecin trouvé."}, status=status.HTTP_404_NOT_FOUND)

        # Generate 30-min slots from 09:00 to 17:00
        all_slots = []
        start_time = datetime.datetime.strptime('09:00', '%H:%M')
        end_time = datetime.datetime.strptime('17:00', '%H:%M')
        while start_time < end_time:
            all_slots.append(start_time.strftime('%H:%M'))
            start_time += datetime.timedelta(minutes=30)
            
        # Get booked slots
        booked_appointments = Appointment.objects.filter(
            medecin=medecin,
            date_rdv=date_obj
        ).exclude(statut='ANNULE')
        
        booked_slots = [rdv.heure_rdv.strftime('%H:%M') for rdv in booked_appointments]
        
        available_slots = [slot for slot in all_slots if slot not in booked_slots]
        
        return Response({"available_slots": available_slots}, status=status.HTTP_200_OK)


class PublicAppointmentCreateView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        medecin = User.objects.filter(role='MEDECIN').first()
        secretaire = User.objects.filter(role='SECRETAIRE').first()
        
        if not medecin or not secretaire:
            return Response({"error": "Configuration système incomplète (Médecin ou Secrétaire introuvable)."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
        data = request.data.copy()
        
        # Prepend [QR] to motif
        motif = data.get('motif', 'Consultation')
        data['motif'] = f"[QR] {motif}"
        
        # Instantiate the exact same serializer used by Secretary
        serializer = AppointmentSerializer(data=data, context={'medecin': medecin, 'secretaire': secretaire})
        
        if serializer.is_valid():
            appointment = serializer.save()
            # Patients are initially just booked in Appointment table with 'EN_ATTENTE'.
            # They will enter the LiveQueue when the secretary marks them 'PRESENT'.
            return Response({
                "message": "Rendez-vous créé avec succès.",
                "id": appointment.id
            }, status=status.HTTP_201_CREATED)
            
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PublicLiveQueueView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        today = timezone.now().date()
        medecin = User.objects.filter(role='MEDECIN').first()
        
        if not medecin:
            return Response({"error": "Aucun médecin trouvé."}, status=status.HTTP_404_NOT_FOUND)

        queue_items = LiveQueue.objects.filter(
            medecin=medecin,
            jour=today,
            appointment__statut__in=['PRESENT', 'EN_CONSULT', 'PENDING_PAYMENT']
        ).select_related('appointment__patient').order_by('numero_passage')

        # Anonymize data
        data = []
        for item in queue_items:
            patient = item.appointment.patient
            anonymous_name = f"{patient.nom} {patient.prenom[0]}." if patient.prenom else patient.nom
            
            data.append({
                "id": item.appointment.id,
                "numero_passage": item.numero_passage,
                "patient": anonymous_name,
                "heure_rdv": item.appointment.heure_rdv.strftime('%H:%M'),
                "statut": item.appointment.statut
            })

        return Response(data, status=status.HTTP_200_OK)


class PublicAppointmentTrackerView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        
        numero_passage = None
        if hasattr(rdv, 'queue_entry'):
            numero_passage = rdv.queue_entry.numero_passage
            
        patient = rdv.patient
        
        data = {
            "id": rdv.id,
            "patient": f"{patient.nom} {patient.prenom}",
            "date_rdv": rdv.date_rdv,
            "heure_rdv": rdv.heure_rdv.strftime('%H:%M'),
            "statut": rdv.statut,
            "numero_passage": numero_passage,
            "motif": rdv.motif
        }
        return Response(data, status=status.HTTP_200_OK)

    def patch(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        
        if rdv.statut == 'ANNULE':
            return Response({"error": "Impossible de reporter un rendez-vous annulé."}, status=status.HTTP_400_BAD_REQUEST)
            
        nouvelle_date = request.data.get('date_rdv')
        nouvel_heure = request.data.get('heure_rdv')
        
        if not nouvelle_date or not nouvel_heure:
            return Response({"error": "La date et l'heure sont obligatoires."}, status=status.HTTP_400_BAD_REQUEST)

        conflict = Appointment.objects.filter(
            medecin=rdv.medecin,
            date_rdv=nouvelle_date,
            heure_rdv=nouvel_heure
        ).exclude(id=rdv.id).exclude(statut='ANNULE').exists()
        
        if conflict:
            return Response({"error": "Ce créneau horaire est déjà réservé."}, status=status.HTTP_400_BAD_REQUEST)

        if str(rdv.date_rdv) != str(nouvelle_date):
            current_numero = rdv.queue_entry.numero_passage if hasattr(rdv, 'queue_entry') else None
            if current_numero is not None:
                rdv.queue_entry.delete()
                LiveQueue.objects.filter(
                    medecin=rdv.medecin,
                    jour=rdv.date_rdv,
                    numero_passage__gt=current_numero
                ).update(numero_passage=F('numero_passage') - 1)

            rdv.date_rdv = nouvelle_date
            rdv.heure_rdv = nouvel_heure
            rdv.statut = 'EN_ATTENTE'
            rdv.save()
            
            # Wait for secretary validation to enter LiveQueue on the new date
            # Do nothing for LiveQueue here.
        else:
            rdv.heure_rdv = nouvel_heure
            rdv.save()

        return Response({"message": "Rendez-vous reporté avec succès."}, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        rdv = get_object_or_404(Appointment, pk=pk)
        
        if rdv.statut == 'ANNULE':
            return Response({"message": "Ce rendez-vous est déjà annulé."}, status=status.HTTP_400_BAD_REQUEST)

        current_numero = rdv.queue_entry.numero_passage if hasattr(rdv, 'queue_entry') else None
        rdv.statut = 'ANNULE'
        rdv.save()

        if current_numero is not None:
            rdv.queue_entry.delete()
            LiveQueue.objects.filter(
                medecin=rdv.medecin,
                jour=rdv.date_rdv,
                numero_passage__gt=current_numero
            ).update(numero_passage=F('numero_passage') - 1)

        return Response({"message": "Rendez-vous annulé avec succès."}, status=status.HTTP_200_OK)
