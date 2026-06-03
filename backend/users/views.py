from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from .serializers import RegisterMedecinSerializer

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