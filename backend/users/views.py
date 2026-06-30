from rest_framework import status, generics
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.parsers import MultiPartParser, FormParser
from django.db.models import Q
from .models import Medecin, Secretaire, ActivityLog
from .serializers import (
    CustomTokenObtainPairSerializer,
    RegisterMedecinSerializer,
    RegisterSecretaireSerializer,
    ProfileUpdateSerializer,
    ActivityLogSerializer,
)

class RegisterMedecinView(APIView):
    permission_classes = [AllowAny] # أي واحد يقدر يدخل لهاد الرابط باش يسجل حساب جديد

    def post(self, request):
        serializer = RegisterMedecinSerializer(data=request.data)
        
        # راني نحيت الغلطة ورجعتها الدالة الافتراضية الصحيحة
        if serializer.is_valid():
            serializer.save()
            return Response(
                {"message": "Compte Médecin créé avec succès !"}, 
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ProfileUpdateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        if hasattr(request.user, 'medecin_profile'):
            serializer = ProfileUpdateSerializer(
                request.user.medecin_profile,
                context={'request': request}
            )
            return Response(serializer.data)
        return Response({"error": "Profile non trouvé"}, status=404)

    def patch(self, request):
        if not hasattr(request.user, 'medecin_profile'):
            return Response({"error": "Seuls les médecins peuvent modifier leur cabinet"}, status=403)
        
        serializer = ProfileUpdateSerializer(
            request.user.medecin_profile, 
            data=request.data, 
            partial=True,
            context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

  #login
class CustomTokenObtainPairView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


#pour ajouter une secrétaire
class AddSecretaireView(APIView):
    permission_classes = [IsAuthenticated] # لازم يكون الطبيب داير Login باش يقدر يضيفها

    def post(self, request):
        # التأكد باللي لي راهو مكونيكتي هو طبيب ماشي شخص آخر
        if request.user.role != 'MEDECIN':
            return Response(
                {"error": "Seuls les médecins peuvent ajouter des secrétaires."}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        # نجبدو بروفايل الطبيب الحالي لي راهو مكونيكتي
        try:
            medecin_profile = request.user.medecin_profile
        except AttributeError:
            return Response(
                {"error": "Profil médecin introuvable."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        # نبعتو البيانات للـ Serializer ونزيدولهم الـ ID تاع الطبيب الحالي تلقائياً
        data = request.data.copy()
        data['medecin_employeur_id'] = medecin_profile.id

        serializer = RegisterSecretaireSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(
                {"message": "Secrétaire ajoutée avec succès !"}, 
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class StandardResultsSetPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

class ActivityLogListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ActivityLogSerializer
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        user = self.request.user
        if user.role != 'MEDECIN':
            # Instead of returning a Response directly, we return an empty queryset. 
            # In a real app we might raise PermissionDenied, but returning none is safer here.
            return ActivityLog.objects.none()

        queryset = ActivityLog.objects.filter(medecin=user).select_related('user').order_by('-created_at')

        # Filters
        action_type = self.request.query_params.get('action_type', None)
        date = self.request.query_params.get('date', None)
        month = self.request.query_params.get('month', None)
        search = self.request.query_params.get('search', None)

        if action_type and action_type != 'ALL':
            queryset = queryset.filter(action_type=action_type)
        
        if date:
            # Format: YYYY-MM-DD
            queryset = queryset.filter(created_at__date=date)
            
        if month:
            # Format: YYYY-MM
            try:
                y, m = month.split('-')
                queryset = queryset.filter(created_at__year=y, created_at__month=m)
            except ValueError:
                pass
                
        if search:
            queryset = queryset.filter(
                Q(description__icontains=search) |
                Q(user__first_name__icontains=search) |
                Q(user__last_name__icontains=search) |
                Q(user__email__icontains=search) |
                Q(target_model__icontains=search)
            )

        return queryset


class SecretaireStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'MEDECIN':
            return Response({"error": "Accès réservé aux médecins."}, status=status.HTTP_403_FORBIDDEN)

        # Find all secretaries linked to this doctor
        from .models import Secretaire
        from appointments.models import Appointment
        from finance.models import PaiementTranche
        from django.db.models import Sum, Count
        from django.utils import timezone
        import datetime

        secretaries = Secretaire.objects.filter(medecin_employeur=request.user.medecin_profile)
        
        now = timezone.now()
        today = now.date()
        start_of_month = today.replace(day=1)

        stats = []
        for sec in secretaries:
            sec_user = sec.user
            sec_name = f"{sec_user.first_name} {sec_user.last_name}".strip() or sec_user.email

            # 1. Appointments created
            rdv_today_count = Appointment.objects.filter(secretaire=sec_user, date_rdv=today).count()
            rdv_month_count = Appointment.objects.filter(secretaire=sec_user, date_rdv__gte=start_of_month, date_rdv__lte=today).count()

            # 2. Payments collected (tranches where appointment was created/managed by secretary)
            # Since secretary validates payments in PayAppointmentView:
            # Let's count payments made on appointments managed by this secretary.
            tranches_today = PaiementTranche.objects.filter(
                appointment__secretaire=sec_user, 
                date_versement__date=today
            ).aggregate(total=Sum('montant_verse'))['total'] or 0.00

            tranches_month = PaiementTranche.objects.filter(
                appointment__secretaire=sec_user, 
                date_versement__date__gte=start_of_month,
                date_versement__date__lte=today
            ).aggregate(total=Sum('montant_verse'))['total'] or 0.00

            stats.append({
                "secretaire_name": sec_name,
                "email": sec_user.email,
                "rdv_created_today": rdv_today_count,
                "rdv_created_this_month": rdv_month_count,
                "collected_today": float(tranches_today),
                "collected_this_month": float(tranches_month),
            })

        return Response(stats, status=status.HTTP_200_OK)