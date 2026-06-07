from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import F, Sum
from django.utils import timezone
from .models import Appointment, LiveQueue, Patient
from .serializers import AppointmentSerializer, LiveQueueReadSerializer, AppointmentReadSerializer
from patients.serializers import PatientMinimalSerializer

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
                jour=today
            ).order_by('numero_passage')
        else:
            return Response({"error": "Rôle non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        serializer = LiveQueueReadSerializer(queue_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 3. تحديث حالة الطابور (PRESENT / EN_CONSULT) ===
class UpdateQueueStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, queue_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        next_status = request.data.get('etat_actuel')
        if next_status not in ['EN_ATTENTE', 'PRESENT', 'EN_CONSULT']:
            return Response({"error": "Statut invalide."}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            item = LiveQueue.objects.get(id=queue_id)
        except LiveQueue.DoesNotExist:
            return Response({"error": "Ticket introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        item.etat_actuel = next_status
        item.save()
        
        rdv = item.appointment
        rdv.statut = next_status
        rdv.save()

        return Response({"message": f"Statut mis à jour vers {next_status}."}, status=status.HTTP_200_OK)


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
        rdv.prix = prix_consultation
        rdv.est_paye = False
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
            
        rdv.est_paye = True
        rdv.save()

        return Response({"message": "Paiement validé avec succès."}, status=status.HTTP_200_OK)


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
class FinanceStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # مسموح للسيكريتيرة والطبيب الاطلاع عليها حسب الدياغرام
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)
            
        today = timezone.now().date()
        
        # حساب المداخيل الإجمالية لليوم الحالي من المواعيد المكتملة المدفوعة
        recette_aujourdhui = Appointment.objects.filter(
            medecin=medecin_user,
            date_rdv=today,
            statut='TERMINE',
            est_paye=True
        ).aggregate(total=Sum('prix'))['total'] or 0.00

        # حساب المداخيل الكلية قاع واش دخل للعيادة
        recette_totale = Appointment.objects.filter(
            medecin=medecin_user,
            statut='TERMINE',
            est_paye=True
        ).aggregate(total=Sum('prix'))['total'] or 0.00
        
        # جلب المعاملات 
        termines = Appointment.objects.filter(
            medecin=medecin_user,
            statut='TERMINE'
        ).order_by('-date_rdv', '-heure_rdv')
        
        transactions = []
        a_payer = []
        
        for t in termines:
            data = {
                "id": t.id,
                "date": f"{t.date_rdv} {t.heure_rdv.strftime('%H:%M')}",
                "patient": f"{t.patient.nom.upper()} {t.patient.prenom}",
                "motif": t.motif,
                "prix": t.prix,
                "est_paye": t.est_paye
            }
            if t.est_paye:
                transactions.append(data)
            else:
                a_payer.append(data)

        return Response({
            "recette_aujourdhui": recette_aujourdhui,
            "recette_totale": recette_totale,
            "transactions": transactions,
            "a_payer": a_payer
        }, status=status.HTTP_200_OK)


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
                "prix": appt.prix,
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