from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import F, Sum
from django.utils import timezone
from django.shortcuts import get_object_or_404
from .models import Appointment, LiveQueue, Patient, Medicament, Ordonnance, Analyse
from .serializers import (
    AppointmentSerializer, LiveQueueReadSerializer, AppointmentReadSerializer,
    PatientMinimalSerializer, MedicamentSerializer, OrdonnanceSerializer,
    AnalyseSerializer
)

# === 1. إنشاء موعد جديد ===
class CreateRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Seules les secrétaires peuvent gérer les rendez-vous."}, status=status.HTTP_403_FORBIDDEN)
        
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


# === 2. الـ Live Queue الذكي اليومي ===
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

        queue_items = LiveQueue.objects.filter(
            medecin=medecin_target,
            jour=today,
            appointment__statut__in=['EN_ATTENTE', 'PRESENT', 'EN_CONSULT', 'PENDING_PAYMENT']
        ).select_related('appointment__patient', 'appointment__medecin').prefetch_related('appointment__paiement_tranches').order_by('appointment__heure_rdv')

        serializer = LiveQueueReadSerializer(queue_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 3. تحديث حالة الطابور حركياً (تم إصلاح الخطأ 400 هنا) ===
class UpdateQueueStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, queue_id):
        # قراءة الحالة سواء أرسلها الفرونت إند باسم statut أو etat_actuel لتفادي أي تعارض
        next_status = request.data.get('statut') or request.data.get('etat_actuel')
        if not next_status:
            return Response({"error": "Le champ statut est obligatoire."}, status=status.HTTP_400_BAD_REQUEST)
            
        if request.user.role != 'SECRETAIRE' and next_status == 'EN_CONSULT':
            return Response({"error": "Seule la secrétaire peut faire entrer un patient en consultation."}, status=status.HTTP_403_FORBIDDEN)

            
        # إصلاح جذري: معرف الـ queue_id المرسل الآن هو دائما معرف الموعد (Appointment ID) 
        rdv = get_object_or_404(Appointment, id=queue_id)
        queue_entry = LiveQueue.objects.filter(appointment=rdv).first()

        # ✅ VÉRIFICATION : Un seul patient EN_CONSULT à la fois par médecin
        if next_status == 'EN_CONSULT':
            today = timezone.now().date()
            deja_en_consult = Appointment.objects.filter(
                medecin=rdv.medecin,
                date_rdv=today,
                statut='EN_CONSULT'
            ).exclude(id=rdv.id).exists()

            if deja_en_consult:
                return Response(
                    {"error": "Impossible de faire entrer ce patient. Le médecin est déjà en consultation avec un autre patient."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        # تحديث حالة الموعد وحفظه
        from django.core.exceptions import ValidationError
        try:
            rdv.statut = next_status
            rdv.save()
            
            # التحكم في مدخلات الطابور بناءً على الحالة الجديدة
            if queue_entry:
                if next_status in ["EN_ATTENTE", "ANNULE"]:
                    current_numero = queue_entry.numero_passage
                    queue_entry.delete()
                    
                    # إعادة الترتيب التلقائي لباقي المرضى في الطابور (Shifting)
                    LiveQueue.objects.filter(
                        medecin=rdv.medecin,
                        jour=rdv.date_rdv,
                        numero_passage__gt=current_numero
                    ).update(numero_passage=F('numero_passage') - 1)
                # No else block needed since etat_actuel is removed; saving the appointment handles the status
            else:
                # إذا تحول الموعد إلى 'PRESENT' أو 'EN_CONSULT' ولم يكن مسجلاً في الطابور اليومي، نقوم بإنشائه
                if next_status in ["PRESENT", "EN_CONSULT"]:
                    today = timezone.now().date()
                    total_today = LiveQueue.objects.filter(medecin=rdv.medecin, jour=today).count()
                    LiveQueue.objects.get_or_create(
                        appointment=rdv,
                        medecin=rdv.medecin,
                        jour=today,
                        defaults={
                            'numero_passage': total_today + 1
                        }
                    )
        except ValidationError as e:
            error_msg = e.messages[0] if hasattr(e, 'messages') and e.messages else str(e)
            if isinstance(e.message_dict, dict):
                error_msg = list(e.message_dict.values())[0][0]
            return Response({"error": error_msg}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            "message": f"Statut mis à jour vers {next_status} avec succès.",
            "statut": next_status
        }, status=status.HTTP_200_OK)

# === 4. إنهاء الفحص وتسجيل السعر وتمريره للسيكريتيرة ===
class TerminateAppointmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, rdv_id):
        # التأكد أن المستخدم هو الطبيب
        if request.user.role != 'MEDECIN':
            return Response({"error": "Seul le médecin peut terminer une consultation."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            rdv = Appointment.objects.get(id=rdv_id, medecin=request.user)
        except Appointment.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        prix_consultation = request.data.get('prix')
        if not prix_consultation:
            return Response({"error": "Veuillez spécifier le prix de la consultation."}, status=status.HTTP_400_BAD_REQUEST)
            
        from django.db import transaction as db_transaction

        try:
            with db_transaction.atomic():
                # 1. تحديث حالة الموعد وتسجيل المبلغ الإجمالي الذي حدده الطبيب (PENDING_PAYMENT)
                rdv.statut = 'PENDING_PAYMENT'
                rdv.montant_total = prix_consultation
                rdv.save()
                
                # 2. (etat_actuel removed from LiveQueue, so no need to update it here)

            return Response({
                "message": "Consultation terminée. En attente de paiement chez la secrétaire.",
                "rdv_id": rdv.id,
                "montant_total": rdv.montant_total
            }, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({"error": f"Une erreur est survenue : {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# === 5. الدفع وتأكيد استلام المبلغ ===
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
        payment_method = request.data.get('payment_method', 'ESPECE')
        
        if not montant_verse:
            montant_verse = float(rdv.montant_total) - float(rdv.montant_paye)
        
        if float(montant_verse) <= 0:
            return Response({"error": "Le montant doit être supérieur à 0 DA."}, status=status.HTTP_400_BAD_REQUEST)
            
        from finance.models import PaiementTranche
        from django.db import transaction as db_transaction

        try:
            with db_transaction.atomic():
                PaiementTranche.objects.create(
                    appointment=rdv, 
                    montant_verse=montant_verse,
                    payment_method=payment_method
                )
                
                # Transition: PENDING_PAYMENT -> PAID -> ARCHIVED
                rdv.statut = 'PAID'
                rdv.save()
                
                rdv.statut = 'ARCHIVED'
                rdv.save()

            return Response({
                "message": f"Paiement de {montant_verse} DA validé avec succès (Méthode: {payment_method}).",
                "statut": rdv.statut
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"error": f"Une erreur est survenue : {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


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
        today = timezone.now().date()
        appointments = Appointment.objects.filter(
            medecin=medecin_employeur,
            date_rdv=today,
            statut__in=['EN_ATTENTE', 'PRESENT']
        ).select_related('patient').order_by('heure_rdv')
        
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

    def _get_medecin_user(self, request):
        """Return the doctor User regardless of whether the caller is MEDECIN or SECRETAIRE."""
        if request.user.role == 'MEDECIN':
            return request.user
        elif request.user.role == 'SECRETAIRE':
            return request.user.secretaire_profile.medecin_employeur.user
        return None

    def get(self, request):
        medecin_user = self._get_medecin_user(request)
        if medecin_user is None:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        # Isolate to only this doctor's patients
        patients = Patient.objects.filter(doctor=medecin_user)

        filter_type = request.query_params.get('filter')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        now = timezone.now().date()

        if filter_type == 'today':
            patients = patients.filter(appointments__date_rdv=now)
        elif filter_type == 'month':
            patients = patients.filter(appointments__date_rdv__year=now.year, appointments__date_rdv__month=now.month)
        elif filter_type == 'year':
            patients = patients.filter(appointments__date_rdv__year=now.year)
        elif filter_type == 'custom' and start_date and end_date:
            patients = patients.filter(appointments__date_rdv__range=[start_date, end_date])

        patients = patients.distinct().order_by('nom')

        from rest_framework.pagination import PageNumberPagination
        paginator = PageNumberPagination()
        paginator.page_size = 20
        paginated_patients = paginator.paginate_queryset(patients, request)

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
            for p in paginated_patients
        ]
        return paginator.get_paginated_response(data)


# === 11. ملف المريض الكامل ===
class PatientDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_medecin_user(self, request):
        if request.user.role == 'MEDECIN':
            return request.user
        elif request.user.role == 'SECRETAIRE':
            return request.user.secretaire_profile.medecin_employeur.user
        return None

    def get(self, request, pk):
        medecin_user = self._get_medecin_user(request)
        if medecin_user is None:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        try:
            patient = Patient.objects.get(pk=pk, doctor=medecin_user)
        except Patient.DoesNotExist:
            return Response({"error": "Patient introuvable"}, status=status.HTTP_404_NOT_FOUND)

        appointments = Appointment.objects.filter(patient=patient).select_related('medecin').annotate(
            total_paye=Sum('paiement_tranches__montant_verse')
        ).order_by('-date_rdv', '-heure_rdv')
        
        consultations = []
        rdvs = []

        for appt in appointments:
            paye = float(appt.total_paye or 0.00)
            reste = float(appt.montant_total) - paye

            rdv_data = {
                "id": appt.id,
                "date": appt.date_rdv,
                "heure": appt.heure_rdv,
                "motif": appt.motif,
                "statut": appt.statut,
                "medecin": f"{appt.medecin.first_name} {appt.medecin.last_name}"
            }
            rdvs.append(rdv_data)

            if appt.statut in ['TERMINE', 'PAID', 'ARCHIVED']:
                consultations.append({
                    "id": appt.id,
                    "date": appt.date_rdv,
                    "heure": appt.heure_rdv,
                    "motif": appt.motif,
                    "prix": appt.montant_total,
                    "paye": paye,
                    "reste": reste,
                    "medecin": f"{appt.medecin.first_name} {appt.medecin.last_name}"
                })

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

    def patch(self, request, pk):
        medecin_user = self._get_medecin_user(request)
        if medecin_user is None:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            patient = Patient.objects.get(pk=pk, doctor=medecin_user)
        except Patient.DoesNotExist:
            return Response({"error": "Patient introuvable"}, status=status.HTTP_404_NOT_FOUND)

        fields_to_update = ['nom', 'prenom', 'date_naissance', 'genre', 'telephone', 'poids', 'taille', 'antecedents']
        for field in fields_to_update:
            if field in request.data:
                val = request.data[field]
                if val == "": val = None
                setattr(patient, field, val)
                
        patient.save()
        return Response({"message": "Informations du patient mises à jour avec succès"}, status=status.HTTP_200_OK)


# === 12. بيانات التقويم والمواعيد المجدولة ===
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


# === 13. دليل الأدوية ===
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


# === 13.5. دليل التحاليل (Catalogue Analyses) ===
class AnalyseListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        analyses = Analyse.objects.filter(medecin=medecin_user)
        serializer = AnalyseSerializer(analyses, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = AnalyseSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AnalyseDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        if request.user.role == 'MEDECIN':
            medecin_user = request.user
        elif request.user.role == 'SECRETAIRE':
            medecin_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)

        try:
            analyse = Analyse.objects.get(pk=pk, medecin=medecin_user)
        except Analyse.DoesNotExist:
            return Response({"error": "Analyse introuvable."}, status=status.HTTP_404_NOT_FOUND)

        analyse.delete()
        return Response({"message": "Analyse supprimée du catalogue."}, status=status.HTTP_200_OK)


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

# === 15. Consultations (Compte-rendu clinique) ===
from .models import Consultation
from .serializers import ConsultationSerializer

class ConsultationMetricLabelsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        labels = [
            "Glycémie",
            "Tension Systolique",
            "Tension Diastolique",
            "Fréquence Cardiaque",
            "Température",
            "Poids",
            "Taille",
            "Saturation en Oxygène (SpO2)",
            "Cholestérol",
            "Hémoglobine Glyquée (HbA1c)",
            "IMC"
        ]
        return Response(labels, status=status.HTTP_200_OK)

class ConsultationListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, patient_id):
        if request.user.role not in ['MEDECIN', 'SECRETAIRE']:
            return Response({"error": "Non autorisé."}, status=status.HTTP_403_FORBIDDEN)
            
        consultations = Consultation.objects.filter(patient_id=patient_id).order_by('-date_consultation', '-created_at')
        serializer = ConsultationSerializer(consultations, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, patient_id):
        if request.user.role != 'MEDECIN':
            return Response({"error": "Seul le médecin peut ajouter une consultation."}, status=status.HTTP_403_FORBIDDEN)
            
        data = request.data.copy()
        data['patient'] = patient_id
        
        serializer = ConsultationSerializer(data=data)
        if serializer.is_valid():
            serializer.save(medecin=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ConsultationUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, pk):
        if request.user.role != 'MEDECIN':
            return Response({"error": "Seul le médecin peut modifier une consultation."}, status=status.HTTP_403_FORBIDDEN)
            
        try:
            consultation = Consultation.objects.get(pk=pk, medecin=request.user)
        except Consultation.DoesNotExist:
            return Response({"error": "Consultation introuvable ou non autorisée."}, status=status.HTTP_404_NOT_FOUND)
            
        serializer = ConsultationSerializer(consultation, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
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
        from users.models import User
        medecin = User.objects.filter(role='MEDECIN').first()
        if not medecin:
            return Response({"error": "Aucun médecin disponible"}, status=status.HTTP_400_BAD_REQUEST)
            
        data = request.data
        patient_data = data.get('patient_data', {})
        telephone = patient_data.get('telephone', '')
        
        # Get or create patient by phone number
        try:
            patient = Patient.objects.get(telephone=telephone)
        except Patient.DoesNotExist:
            patient = Patient.objects.create(
                nom=patient_data.get('nom', ''),
                prenom=patient_data.get('prenom', ''),
                date_naissance=patient_data.get('date_naissance', '1990-01-01'),
                genre=patient_data.get('genre', 'M'),
                telephone=telephone,
                taille=float(patient_data['taille']) if patient_data.get('taille') else None,
                poids=float(patient_data['poids']) if patient_data.get('poids') else None,
                doctor=medecin,
            )
        
        # Create appointment (use medecin as secretaire for public bookings)
        try:
            rdv = Appointment.objects.create(
                patient=patient,
                medecin=medecin,
                secretaire=medecin,
                date_rdv=data.get('date_rdv'),
                heure_rdv=data.get('heure_rdv'),
                motif=data.get('motif', 'Consultation standard'),
                statut='EN_ATTENTE'
            )
            return Response({"id": rdv.id, "message": "Rendez-vous créé"}, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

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
