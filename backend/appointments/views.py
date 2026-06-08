from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import F, Sum
from django.utils import timezone
from .models import Appointment, LiveQueue, Patient, Medicament, Ordonnance
from .serializers import (
    AppointmentSerializer, LiveQueueReadSerializer, AppointmentReadSerializer,
    PatientMinimalSerializer, MedicamentSerializer, OrdonnanceSerializer
)

# === 1. إنشاء موعد جديد ===
class CreateRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Seules les secréتاير peuvent gérer les rendez-vous."}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            secretaire_profile = request.user.secretaire_profile
            medecin_profile = secretaire_profile.medecin_employeur
            medecin_user_obj = medecin_profile.user if hasattr(medecin_profile, 'user') else medecin_profile
        except AttributeError:
            return Response({"error": "Profil secrétaire ou médecin employeur introuvable."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = AppointmentSerializer(data=request.data, context={'medecin': medecin_user_obj, 'secretaire': request.user})
        
        if serializer.is_valid():
            serializer.save()
            return Response({"message": "Rendez-vous créé (En attente)."}, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# === 2. الـ Live Queue الذكي اليومي (Optimized) ===
class LiveQueueTodayView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.now().date()
        
        if request.user.role == 'MEDECIN':
            medecin_target = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_target = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Rôle non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        # Optimization: إستعمال select_related لمنع الـ N+1 Queries تماماً
        queue_items = LiveQueue.objects.filter(
            medecin=medecin_target,
            jour=today,
            appointment__statut__in=['PRESENT', 'EN_CONSULT']
        ).select_related('appointment__patient', 'appointment__medecin').order_by('numero_passage')

        serializer = LiveQueueReadSerializer(queue_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 3. تحديث حالة الطابور حركياً ===
class UpdateQueueStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, queue_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        next_status = request.data.get('statut')
        if not next_status:
            return Response({"error": "Le champ statut est obligatoire."}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            queue_entry = LiveQueue.objects.get(id=queue_id)
            rdv = queue_entry.appointment
        except LiveQueue.DoesNotExist:
            return Response({"error": "Entrée de file d'attente introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        rdv.statut = next_status
        rdv.save()
        
        if next_status in ["EN_ATTENTE", "ANNULE"]:
            current_numero = queue_entry.numero_passage
            queue_entry.delete()
            
            # إعادة الترتيب التلقائي (Shifting)
            LiveQueue.objects.filter(
                medecin=rdv.medecin,
                jour=rdv.date_rdv,
                numero_passage__gt=current_numero
            ).update(numero_passage=F('numero_passage') - 1)
        else:
            queue_entry.etat_actuel = next_status
            queue_entry.save()

        return Response({
            "message": f"Statut mis à jour vers {next_status} avec succès.",
            "statut": next_status
        }, status=status.HTTP_200_OK)


# === 4. إنهاء الفحص وتسجيل السعر (الطبيب) ===
class TerminateAppointmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, rdv_id):
        if request.user.role != 'MEDECIN':
            return Response({"error": "Seul le médecin peut terminer une consultation."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            rdv = Appointment.objects.get(id=rdv_id, medecin=request.user)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        prix_consultation = request.data.get('prix')
        if not prix_consultation:
            return Response({"error": "Veuillez spécifier le prix de la consultation."}, status=status.HTTP_400_BAD_REQUEST)
            
        rdv.statut = 'TERMINE'
        rdv.montant_total = prix_consultation
        rdv.save()
        
        if hasattr(rdv, 'queue_entry'):
            rdv.queue_entry.delete()

        return Response({"message": "Consultation terminée et prix enregistré."}, status=status.HTTP_200_OK)


# === 5. الدفع وتأكيد استلام المبلغ (مؤمنة 100%) ===
class PayAppointmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Seule la secrétaire peut valider le paiement."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            rdv = Appointment.objects.get(id=rdv_id)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)
        
        montant_verse = request.data.get('montant_verse')
        if not montant_verse:
            # الحساب التلقائي المتبقي الآمن
            montant_verse = float(rdv.montant_total) - float(rdv.montant_paye)
        
        if float(montant_verse) <= 0:
            return Response({"error": "Le montant doit être supérieur à 0 DA."}, status=status.HTTP_400_BAD_REQUEST)
            
        from finance.models import PaiementTranche
        PaiementTranche.objects.create(appointment=rdv, montant_verse=montant_verse)

        return Response({"message": f"Paiement de {montant_verse} DA validé avec succès."}, status=status.HTTP_200_OK)


# === 6. إلغاء موعد ===
class CancelRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rdv = Appointment.objects.get(id=rdv_id)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)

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

        return Response({"message": "Rendez-vous annulé !"}, status=status.HTTP_200_OK)


# === 7. تأجيل موعد ===
class ReportRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rdv = Appointment.objects.get(id=rdv_id)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)

        nouvelle_date = request.data.get('date_rdv')
        nouvel_heure = request.data.get('heure_rdv')
        motif = request.data.get('motif', rdv.motif)

        if not nouvelle_date or not nouvel_heure:
            return Response({"error": "La date_rdv et heure_rdv sont obligatoires."}, status=status.HTTP_400_BAD_REQUEST)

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
            rdv.motif = motif
            rdv.statut = 'EN_ATTENTE'
            rdv.save()

            total_rdv_new_date = Appointment.objects.filter(medecin=rdv.medecin, date_rdv=nouvelle_date).count()
            LiveQueue.objects.create(
                appointment=rdv,
                medecin=rdv.medecin,
                jour=nouvelle_date,
                numero_passage=total_rdv_new_date
            )
        else:
            rdv.heure_rdv = nouvel_heure
            rdv.motif = motif
            rdv.save()

        return Response({"message": "Rendez-vous reporté avec succès !"}, status=status.HTTP_200_OK)


# === 8. عرض الـ Planning كامل للسيكريتيرة ===
class PlanningRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
        
        medecin_employeur = request.user.secretaire_profile.medecin_employeur.user
        appointments = Appointment.objects.filter(
            medecin=medecin_employeur,
            statut__in=['EN_ATTENTE', 'PRESENT', 'EN_CONSULT']
        ).select_related('patient').order_by('date_rdv', 'heure_rdv')
        
        serializer = AppointmentReadSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 9. إعادة ترتيب الطابور ===
class ReorderQueueView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        ordered_ids = request.data.get('ordered_ids', [])
        for index, item_id in enumerate(ordered_ids):
            LiveQueue.objects.filter(id=item_id).update(numero_passage=index + 1)
        return Response({"message": "File d'attente réorganisée !"}, status=status.HTTP_200_OK)


# === 10. عرض قائمة المرضى ===
class PatientListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        patients = Patient.objects.all().order_by('nom')
        data = [
            {
                "id": p.id,
                "nom": p.nom,
                "prenom": p.prenom,
                "date_naissance": p.date_naissance,
                "genre": p.genre,
                "telephone": p.telephone,
                "antecedents": p.antecedents or ''
            }
            for p in patients
        ]
        return Response(data, status=status.HTTP_200_OK)


# === 11. تفاصيل المريض والملف الطبي المالي ===
class PatientDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            patient = Patient.objects.get(pk=pk)
        except Patient.DoesNotExist:
            return Response({"error": "Patient introuvable"}, status=status.HTTP_404_NOT_FOUND)

        appointments = Appointment.objects.filter(patient=patient).select_related('medecin').order_by('-date_rdv', '-heure_rdv')
        
        consultations = [
            {
                "id": appt.id,
                "date": appt.date_rdv,
                "heure": appt.heure_rdv,
                "motif": appt.motif,
                "prix": appt.montant_total,
                "paye": appt.montant_paye,
                "reste": appt.reste_a_payer,
                "medecin": f"{appt.medecin.first_name} {appt.medecin.last_name}"
            }
            for appt in appointments if appt.statut == 'TERMINE'
        ]

        rdvs = [
            {
                "id": appt.id,
                "date": appt.date_rdv,
                "heure": appt.heure_rdv,
                "motif": appt.motif,
                "statut": appt.statut,
                "medecin": f"{appt.medecin.first_name} {appt.medecin.last_name}"
            }
            for appt in appointments
        ]

        return Response({
            "info": {
                "id": patient.id,
                "nom": patient.nom,
                "prenom": patient.prenom,
                "date_naissance": patient.date_naissance,
                "genre": patient.genre,
                "telephone": patient.telephone,
                "poids": patient.poids,
                "taille": patient.taille,
                "antecedents": patient.antecedents or 'Aucun antécédent connu.'
            },
            "consultations": consultations,
            "rdvs": rdvs,
            "documents": []
        }, status=status.HTTP_200_OK)


# === 12. بيانات التقويم ===
class CalendarDataView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')

        now = timezone.now().date()
        target_month = int(month_str) if month_str else now.month
        target_year = int(year_str) if year_str else now.year

        today_count = Appointment.objects.filter(medecin=medecin_user, date_rdv=now).exclude(statut='ANNULE').count()
        month_count = Appointment.objects.filter(medecin=medecin_user, date_rdv__year=target_year, date_rdv__month=target_month).exclude(statut='ANNULE').count()

        appointments = Appointment.objects.filter(
            medecin=medecin_user,
            date_rdv__year=target_year,
            date_rdv__month=target_month
        ).select_related('patient').exclude(statut='ANNULE').order_by('date_rdv', 'heure_rdv')

        serializer = AppointmentReadSerializer(appointments, many=True)

        return Response({
            "stats": {
                "today_count": today_count,
                "month_count": month_count
            },
            "appointments": serializer.data
        }, status=status.HTTP_200_OK)


# === 13. دليل الأدوية للطبيب ===
class MedicamentListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        meds = Medicament.objects.filter(medecin=medecin_user)
        serializer = MedicamentSerializer(meds, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = MedicamentSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MedicamentDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        try:
            med = Medicament.objects.get(pk=pk, medecin=medecin_user)
        except Medicament.DoesNotExist:
            return Response({"error": "Médicament introuvable."}, status=status.HTTP_404_NOT_FOUND)

        med.delete()
        return Response({"message": "Médicament supprimé du catalogue."}, status=status.HTTP_200_OK)


# === 14. الوصفات الطبية (Ordonnances) ===
class OrdonnanceCreateListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, patient_id):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        # Optimization: prefetch_related لجلب تفاصيل الوصفة كاملة في استعلام واحد
        ordonnances = Ordonnance.objects.filter(patient_id=patient_id, medecin=medecin_user).prefetch_related('items')
        serializer = OrdonnanceSerializer(ordonnances, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, patient_id):
        data = request.data.copy()
        data['patient'] = patient_id
        
        serializer = OrdonnanceSerializer(data=data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)