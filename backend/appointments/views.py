from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from django.db.models import F
from .models import RendezVous, LiveQueue
from .serializers import RendezVousSerializer
from django.utils import timezone
from .serializers import LiveQueueReadSerializer, RendezVousReadSerializer


# === 1. إنشاء موعد جديد (مع التحقق من المريض أو إنشائه تلقائياً) ===
class CreateRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response(
                {"error": "Seules les secrétaires peuvent gérer les rendez-vous."}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        try:
            secretaire_profile = request.user.secretaire_profile
            medecin_employeur = secretaire_profile.medecin_employeur
        except AttributeError:
            return Response(
                {"error": "Profil secrétaire ou médecin employeur introuvable."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = RendezVousSerializer(data=request.data, context={'medecin': medecin_employeur})
        if serializer.is_valid():
            serializer.save()
            return Response(
                {"message": "Rendez-vous créé et ajouté à la liste d'attente avec succès !"}, 
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# === 2. إلغاء موعد وتقديم باقي المرضى في الـ LiveQueue ===
class CancelRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rdv = RendezVous.objects.get(id=rdv_id)
        except RendezVous.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)

        if rdv.statut == 'Annulé':
            return Response({"message": "Ce rendez-vous est déjà annulé."}, status=status.HTTP_400_BAD_REQUEST)

        current_numero = rdv.queue_item.numero_passage if hasattr(rdv, 'queue_item') else None

        rdv.statut = 'Annulé'
        rdv.save()

        if current_numero is not None:
            rdv.queue_item.delete()  # نحي التيكيت تاعو
            LiveQueue.objects.filter(
                rdv__medecin=rdv.medecin,
                rdv__date_rdv=rdv.date_rdv,
                numero_passage__gt=current_numero
            ).update(numero_passage=F('numero_passage') - 1)

        return Response({"message": "Rendez-vous annulé et file d'attente mise à jour !"}, status=status.HTTP_200_OK)


# === 3. تأجيل أو تغيير موعد (Rapporter / Modifier RDV) ===
class ReportRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, rdv_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)

        try:
            rdv = RendezVous.objects.get(id=rdv_id)
        except RendezVous.DoesNotExist:
            return Response({"error": "Rendez-vous introuvable."}, status=status.HTTP_404_NOT_FOUND)

        nouvelle_date = request.data.get('date_rdv')
        nouvel_heure = request.data.get('heure_rdv')
        motif = request.data.get('motif', rdv.motif)

        if not nouvelle_date or not nouvel_heure:
            return Response({"error": "La date_rdv et heure_rdv sont obligatoires."}, status=status.HTTP_400_BAD_REQUEST)

        # إذا تبدلت لادات، لازم نحيو المريض من الطابور القديم ونقدمو الناس لي موراااه
        if str(rdv.date_rdv) != str(nouvelle_date):
            current_numero = rdv.queue_item.numero_passage if hasattr(rdv, 'queue_item') else None
            
            if current_numero is not None:
                rdv.queue_item.delete()  # حذف تذكرته القديمة
                
                # تقديم الناس لي بقاو في اليوم القديم
                LiveQueue.objects.filter(
                    rdv__medecin=rdv.medecin,
                    rdv__date_rdv=rdv.date_rdv,
                    numero_passage__gt=current_numero
                ).update(numero_passage=F('numero_passage') - 1)

            # حفظ البيانات الجديدة في جدول الموعد أولاً
            rdv.date_rdv = nouvelle_date
            rdv.heure_rdv = nouvel_heure
            rdv.motif = motif
            rdv.statut = 'En attente'
            rdv.save()

            # دوكا نحسبولو رقم تذكرة جديد (الموعد الحالي راهو محسوب ديجا لداخل)
            total_rdv_new_date = RendezVous.objects.filter(
                medecin=rdv.medecin, 
                date_rdv=nouvelle_date
            ).count()

            # نكرييولو تيكيت جديد في الطابور تاع النهار الجديد بالرقم الصحيح تماماً
            LiveQueue.objects.create(
                rdv=rdv,
                numero_passage=total_rdv_new_date
            )
        else:
            # إذا غيّر الوقت أو الموتيف برك بلا ما تبدل لادات
            rdv.heure_rdv = nouvel_heure
            rdv.motif = motif
            rdv.save()

        return Response({"message": "Rendez-vous reporté et mis à jour avec succès !"}, status=status.HTTP_200_OK)
    


# === 4. عرض الطابور الحي (Live Queue) تاع اليوم الحالي فقط ===
class LiveQueueTodayView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
        
        # جلب الطبيب تاع السيكريتيرة
        medecin_employeur = request.user.secretaire_profile.medecin_employeur
        
        # لادات تاع اليوم الحالي في السيرفر
        today = timezone.now().date()

        # نجبدو كامل التيكيتات تاع اليوم، تاع هاد الميدسان، ونرتبوهم بالـ numero_passage
        queue_items = LiveQueue.objects.filter(
            rdv__medecin=medecin_employeur,
            rdv__date_rdv=today
        ).order_by('numero_passage')

        serializer = LiveQueueReadSerializer(queue_items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 5. عرض جدول المواعيد كامل (Planning) للميدسان ===
class PlanningRendezVousView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
        
        medecin_employeur = request.user.secretaire_profile.medecin_employeur

        # نجبدو كامل المواعيد تاع هاد الميدسان ونرتبوهم بالأحدث (أو حسب التاريخ والوقت)
        # تقدر تفلتريهم مبعد بالـ date من الـ Electron إذا حبيت
        appointments = RendezVous.objects.filter(
            medecin=medecin_employeur
        ).order_by('date_rdv', 'heure_rdv')

        serializer = RendezVousReadSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# === 6. تحديث حالة طابور الانتظار (Update Queue Status) ===
class UpdateQueueStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, queue_id):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        next_status = request.data.get('etat_actuel')
        if next_status not in ['En attente', 'Chez le médecin', 'Terminé']:
            return Response({"error": "Statut de file d'attente invalide."}, status=status.HTTP_400_BAD_REQUEST)
            
        try:
            item = LiveQueue.objects.get(id=queue_id)
        except LiveQueue.DoesNotExist:
            return Response({"error": "Ticket introuvable."}, status=status.HTTP_404_NOT_FOUND)
            
        item.etat_actuel = next_status
        if next_status == 'Chez le médecin' and not item.heure_entree:
            item.heure_entree = timezone.now().time()
        item.save()
        
        # تحديث حالة الموعد المقابل أيضاً
        rdv = item.rdv
        if next_status == 'Terminé':
            rdv.statut = 'Terminé'
        elif next_status == 'Chez le médecin':
            rdv.statut = 'Présent'
        rdv.save()

        return Response({"message": "Statut de la file d'attente mis à jour avec succès !"}, status=status.HTTP_200_OK)


# === 7. إعادة ترتيب طابور الانتظار (Reorder Queue) ===
class ReorderQueueView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != 'SECRETAIRE':
            return Response({"error": "Action non autorisée."}, status=status.HTTP_403_FORBIDDEN)
            
        ordered_ids = request.data.get('ordered_ids', []) # قائمة معرفات التذاكر بالترتيب الجديد
        
        for index, item_id in enumerate(ordered_ids):
            LiveQueue.objects.filter(id=item_id).update(numero_passage=index + 1)
            
        return Response({"message": "File d'attente réorganisée avec succès !"}, status=status.HTTP_200_OK)