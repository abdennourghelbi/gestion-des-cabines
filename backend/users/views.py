from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.permissions import IsAuthenticated
from .serializers import CustomTokenObtainPairSerializer, RegisterMedecinSerializer, RegisterSecretaireSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from .models import Medecin, Secretaire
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