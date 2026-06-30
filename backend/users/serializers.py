from rest_framework import serializers
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import Medecin, Secretaire, ActivityLog

User = get_user_model()

class ProfileUpdateSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=False, allow_blank=True)
    last_name  = serializers.CharField(source='user.last_name',  required=False, allow_blank=True)
    email      = serializers.EmailField(source='user.email',      required=False)
    telephone  = serializers.CharField(source='user.telephone',  required=False, allow_blank=True)

    class Meta:
        model = Medecin
        fields = [
            'first_name', 'last_name', 'email', 'telephone',
            'specialite', 'nom_cabinet', 'adresse_cabinet', 'tarif_consultation', 'photo_profile'
        ]
        extra_kwargs = {
            'specialite':         {'required': False, 'allow_blank': True},
            'nom_cabinet':        {'required': False, 'allow_blank': True},
            'adresse_cabinet':    {'required': False, 'allow_blank': True},
            'tarif_consultation': {'required': False},
            'photo_profile':      {'required': False},
        }

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        user = instance.user

        if 'first_name' in user_data:
            user.first_name = user_data['first_name']
        if 'last_name' in user_data:
            user.last_name = user_data['last_name']
        if 'email' in user_data:
            user.email = user_data['email']
        if 'telephone' in user_data:
            user.telephone = user_data['telephone']
        user.save()

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance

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


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        
        # نزيدو معلومات المستخدم لي يسحقها الـ Frontend ديريكت
        data['id'] = self.user.id
        data['email'] = self.user.email
        data['first_name'] = self.user.first_name
        data['last_name'] = self.user.last_name
        data['role'] = self.user.role
        
        # إذا كان طبيب نرجعو الـ ID تاع بروفايل الطبيب
        if self.user.role == 'MEDECIN' and hasattr(self.user, 'medecin_profile'):
            data['profile_id'] = self.user.medecin_profile.id
        # إذا كانت سيكريتيرة نرجعو الـ ID تاعها وتـاع الطبيب لي تخدم عندو
        elif self.user.role == 'SECRETAIRE' and hasattr(self.user, 'secretaire_profile'):
            data['profile_id'] = self.user.secretaire_profile.id
            data['medecin_employeur_id'] = self.user.secretaire_profile.medecin_employeur.id
            
        return data
    

#pour creé secrétaire
class RegisterSecretaireSerializer(serializers.ModelSerializer):
    # الحقل هادا باش نربطو السيكريتيرة بالطبيب لي كرياها تلقائياً
    medecin_employeur_id = serializers.IntegerField(write_only=True, required=False)

    class Meta:
        model = User
        fields = [
            'email', 'password', 'first_name', 'last_name', 'telephone', 'medecin_employeur_id'
        ]
        extra_kwargs = {
            'password': {'write_only': True},
            'first_name': {'required': True},
            'last_name': {'required': True},
        }

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Cet email est déjà utilisé pour un autre compte.")
        return value

    def create(self, validated_data):
        # نجبدو الـ ID تاع الطبيب (راح نجيبوه من الـ request.user ديريكت في الـ view)
        medecin_employeur_id = validated_data.pop('medecin_employeur_id', None)

        if not medecin_employeur_id:
            raise serializers.ValidationError("Le médecin employeur est obligatoire.")

        try:
            medecin = Medecin.objects.get(id=medecin_employeur_id)
        except Medecin.DoesNotExist:
            raise serializers.ValidationError("Le médecin spécifié n'existe pas.")

        # نكرييو حساب الـ User الخاص بالسيكريتيرة
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            telephone=validated_data.get('telephone', ''),
            role='SECRETAIRE' # الـ role هنا سيكريتيرة
        )

        # نكرييو بروفايل السيكريتيرة ونربطوه بالطبيب
        Secretaire.objects.create(
            user=user,
            medecin_employeur=medecin
        )

        return user


class ActivityLogSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()
    user_role = serializers.CharField(source='user.role', read_only=True)
    created_at = serializers.DateTimeField(format='%Y-%m-%d %H:%M:%S', read_only=True)

    class Meta:
        model = ActivityLog
        fields = ['id', 'user', 'user_role', 'action_type', 'target_model', 'description', 'created_at']

    def get_user(self, obj):
        return f'{obj.user.first_name} {obj.user.last_name}' if obj.user.first_name else obj.user.email
