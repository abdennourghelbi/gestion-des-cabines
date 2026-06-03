from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Medecin

User = get_user_model()

class RegisterMedecinSerializer(serializers.ModelSerializer):
    # نزيدو الحقول تاع العيادة لي جايين في جدول Medecin باش الطبيب يدخلهم كامل خطرة وحدة في الـ Form
    specialite = serializers.CharField(write_only=True)
    nom_cabinet = serializers.CharField(write_only=True)
    adresse_cabinet = serializers.CharField(write_only=True)
    tarif_consultation = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, default=0.0, write_only=True)

    class Meta:
        model = User
        fields = [
            'email', 'password', 'first_name', 'last_name', 'telephone',
            'specialite', 'nom_cabinet', 'adresse_cabinet', 'tarif_consultation'
        ]
        extra_kwargs = {
            'password': {'write_only': True}, # المودباس يتبعث برك وما يرجعش يبان في الـ JSON لحماية البيانات
            'first_name': {'required': True},
            'last_name': {'required': True},
        }

    def validate_email(self, value):
        # التأكد باللي الإيميل ماشي مسجل بيه طبيب واحدآخر من قبل
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Cet email est déjà utilisé.")
        return value

    def create(self, validated_data):
        # 1. نجبدو معلومات العيادة وحدها
        specialite = validated_data.pop('specialite')
        nom_cabinet = validated_data.pop('nom_cabinet')
        adresse_cabinet = validated_data.pop('adresse_cabinet')
        tarif_consultation = validated_data.pop('tarif_consultation', 0.0)

        # 2. نكرييو حساب الـ User الرئيسي ونشفروا المودباس تلقائياً
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            telephone=validated_data.get('telephone', ''),
            role='MEDECIN' # السكريبت يرجع الـ role طبيب ديريكت
        )

        # 3. نكرييو بروفايل الطبيب ونربطوه بالـ User لي تكريا دوكا
        Medecin.objects.create(
            user=user,
            specialite=specialite,
            nom_cabinet=nom_cabinet,
            adresse_cabinet=adresse_cabinet,
            tarif_consultation=tarif_consultation
        )

        return user