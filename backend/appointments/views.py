from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import F, Sum
from django.utils import timezone
from .models import Appointment, LiveQueue, Patient, Medicament, Ordonnance, PrescriptionItem
from .serializers import (
    AppointmentSerializer, LiveQueueReadSerializer, AppointmentReadSerializer,
    PatientMinimalSerializer, MedicamentSerializer, OrdonnanceSerializer
)

# === 1. إنشاء موعد جديد (مع تصحيح الـ Validation لمنع الـ 500) ===
class CreateRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Seules les secrétaires peuvent gérer les rendez-vous."}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            secretaire_profile = request.user.secretaire_profile
            medecin_profile = secretaire_profile.medecin_employeur
            # نضمنوا دائماً تمرير الـ User Instance الحقيقي
            medecin_user_obj = medecin_profile.user if hasattr(medecin_profile, 'user') else medecin_profile
        except AttributeError:
            return Response({"error": "Profil secrétaire ou médecin employeur introuvable."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = AppointmentSerializer(data=request.data, context={'medecin': medecin_user_obj, 'secretaire': request.user})
        
        # الكود الحاسم: لو التاريخ غلط (مثلا فيه فراغات)، الـ API يحبس هنا ويرجع ليرور 400 بلا ما يكسر السيرفر
        if serializer.is_valid():
            serializer.save()
            return Response({"message": "Rendez-vous créé (En attente) et ajouté à la file d'attente."}, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# === 2. الـ Live Queue الذكي (للطبيب والسيكريتيرة) ===
class LiveQueueTodayView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.now().date()
        
        if request.user.role == 'MEDECIN':
            queue_items = LiveQueue.objects.filter(
                medecin=request.user,
                jour=today,
                appointment__statut__in=['PRESENT', 'EN_CONSULT']
            ).order_by('numero_passage')
            
        elif request.user.role == 'SECRETAIRE':
            medecin_employeur = request.user.secretaire_profile.medecin_employeur.user
            queue_items = LiveQueue.objects.filter(
                medecin=medecin_employeur,
                jour=today,
                appointment__statut__in=['PRESENT', 'EN_CONSULT']
            ).order_by('numero_passage')
        else:
            return Response({"error": "Rôle non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        serializer = LiveQueueReadSerializer(queue_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 3. تحديث حالة الطابور (PRESENT / EN_CONSULT) ===
class UpdateQueueStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        next_status = request.data.get('etat_actuel') or request.data.get('statut')
        if not next_status:
            return Response({"error": "Le champ statut est obligatoire."}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            rdv = Appointment.objects.get(id=rdv_id)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        # تحديث حالة الموعد في كل الحالات
        rdv.statut = next_status
        rdv.save()
        
        # 🎯 الـ Logic تاعك الحركي:
        # إذا رجعت الحالة "PRESENT" (المريض وصل)، نطلعوه في الـ LiveQueue ديريكت
        if next_status == "PRESENT":
            # نحسبو شحال كاين من واحد ديجا راهو "PRESENT" أو دخل لداخل "EN_CONSULT" باش نعطوه رقم الترتيب
            total_active_today = LiveQueue.objects.filter(
                medecin=rdv.medecin, 
                jour=rdv.date_rdv,
                etat_actuel__in=['PRESENT', 'EN_CONSULT']
            ).count()

            # نكريو التيكيت في الطابور الحي إذا ماكانش مكري ديجا
            LiveQueue.objects.get_or_create(
                appointment=rdv,
                defaults={
                    'medecin': rdv.medecin,
                    'jour': rdv.date_rdv,
                    'numero_passage': total_active_today + 1, # ياخذ الرقم التالي في الطابور
                    'etat_actuel': "PRESENT"
                }
            )

        # إذا تبدلت الحالة داخل الـ Queue (مثلا تأجيل/تراجع أو إلغاء)
        elif next_status in ["EN_ATTENTE", "ANNULE"]:
            # إذا رجع EN_ATTENTE أو ANNULE، يتنحى قاع من الطابور الحي
            if hasattr(rdv, 'queue_entry'):
                current_numero = rdv.queue_entry.numero_passage
                rdv.queue_entry.delete()
                
                # إعادة ترتيب الناس لي جاو وراه في الطابور (Shifting)
                LiveQueue.objects.filter(
                    medecin=rdv.medecin,
                    jour=rdv.date_rdv,
                    numero_passage__gt=current_numero
                ).update(numero_passage=F('numero_passage') - 1)
        
        else:
            # لأي حالة أخرى (مثل EN_CONSULT)، نحدثو الحالة داخل التيكيت برك إذا كان موجود
            if hasattr(rdv, 'queue_entry'):
                rdv.queue_entry.etat_actuel = next_status
                rdv.queue_entry.save()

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

# === 4.1. الدفع وتأكيد استلام المبلغ (السيكريتيرة) ===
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
            # For backward compatibility with the old frontend if it just hits pay
            montant_verse = float(rdv.montant_total) - float(rdv.montant_paye)
        
        if float(montant_verse) <= 0:
            return Response({"error": "Montant invalide ou rendez-vous déjà payé."}, status=status.HTTP_400_BAD_REQUEST)
            
        from finance.models import PaiementTranche
        PaiementTranche.objects.create(appointment=rdv, montant_verse=montant_verse)

        return Response({"message": f"Paiement de {montant_verse} DA validé avec succès."}, status=status.HTTP_200_OK)


# === 5. إلغاء موعد ===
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


# === 6. تأجيل موعد ===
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


# === 7. عرض الـ Planning كامل للسيكريتيرة ===
class PlanningRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
        
        medecin_employeur = request.user.secretaire_profile.medecin_employeur.user
        appointments = Appointment.objects.filter(
            medecin=medecin_employeur,
            statut__in=['EN_ATTENTE', 'PRESENT', 'EN_CONSULT']
        ).order_by('date_rdv', 'heure_rdv')
        serializer = AppointmentReadSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 8. إعادة ترتيب الطابور حركياً ===
class ReorderQueueView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        ordered_ids = request.data.get('ordered_ids', [])
        for index, item_id in enumerate(ordered_ids):
            LiveQueue.objects.filter(id=item_id).update(numero_passage=index + 1)
        return Response({"message": "File d'attente réorganisée !"}, status=status.HTTP_200_OK)


# ========================================================
# === 🆕 إضافات جديدة بناءً على الـ Use Case Diagram ===
# ========================================================

# === 9. إدارة المالية وعرض المداخيل (Gérer la finance) ===
# This route (FinanceStatsView) is now handled by the new `finance` app's `DoctorFinanceStatsView` 
# or can be redirected to it. For backward compatibility if needed, we'll keep it or let the frontend use the new endpoint.
# Since the frontend will be updated, we can simply leave this as is (it will fail since prix and est_paye are removed)
# Actually, I will remove FinanceStatsView from here and urls since we are migrating to finance app.


# === 10. عرض قائمة المرضى (Consulter la liste des patients) ===
class PatientListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # مسموح للجميع رؤية قائمة المرضى المسجلين
        patients = Patient.objects.all().order_by('nom')
        serializer = PatientMinimalSerializer(patients, many=True)
        # Add id to the serializer output manually since PatientMinimalSerializer doesn't include it
        data = []
        for p in patients:
            data.append({
                "id": p.id,
                "nom": p.nom,
                "prenom": p.prenom,
                "date_naissance": p.date_naissance,
                "genre": p.genre,
                "telephone": p.telephone,
                "antecedents": getattr(p, 'antecedents', '') # safely get if exists
            })
        return Response(data, status=status.HTTP_200_OK)

class PatientDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            patient = Patient.objects.get(pk=pk)
        except Patient.DoesNotExist:
            return Response({"error": "Patient introuvable"}, status=status.HTTP_404_NOT_FOUND)

        # Get appointments for this patient
        appointments = Appointment.objects.filter(patient=patient).order_by('-date_rdv', '-heure_rdv')
        
        # Separate them into 'Consultations' (TERMINE) and 'Rendez-vous' (others)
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
                "antecedents": getattr(patient, 'antecedents', 'Aucun antécédent connu.')
            },
            "consultations": consultations,
            "rdvs": rdvs,
            "documents": [] # Placeholder for now
        }, status=status.HTTP_200_OK)



# === 11. بيانات التقويم (Calendar Data) ===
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

        # Stats
        today_count = Appointment.objects.filter(
            medecin=medecin_user,
            date_rdv=now
        ).exclude(statut='ANNULE').count()

        month_count = Appointment.objects.filter(
            medecin=medecin_user,
            date_rdv__year=target_year,
            date_rdv__month=target_month
        ).exclude(statut='ANNULE').count()

        # All appointments for the month (excluding cancelled)
        appointments = Appointment.objects.filter(
            medecin=medecin_user,
            date_rdv__year=target_year,
            date_rdv__month=target_month
        ).exclude(statut='ANNULE').order_by('date_rdv', 'heure_rdv')

        serializer = AppointmentReadSerializer(appointments, many=True)

        return Response({
            "stats": {
                "today_count": today_count,
                "month_count": month_count
            },
            "appointments": serializer.data
        }, status=status.HTTP_200_OK)


# === 12. إدارة دليل الأدوية للطبيب (Medicaments Catalog) ===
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


# === 13. إنشاء وعرض الوصفات الطبية (Ordonnances) ===
class OrdonnanceCreateListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, patient_id):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        ordonnances = Ordonnance.objects.filter(patient_id=patient_id, medecin=medecin_user)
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

