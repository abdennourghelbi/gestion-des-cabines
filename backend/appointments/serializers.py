from rest_framework import serializers
from .models import RendezVous, LiveQueue
from patients.models import Patient
from patients.serializers import PatientMinimalSerializer # استيراد السيريالايزر من الـ app patient ديريكت
from patients.serializers import PatientMinimalSerializer


class RendezVousSerializer(serializers.ModelSerializer):
    medecin = serializers.PrimaryKeyRelatedField(read_only=True)
    
    # هنا عيطنا لمعلومات المريض كـ Object كامل مبني على الموديل تاعو
    patient_data = PatientMinimalSerializer(write_only=True)

    class Meta:
        model = RendezVous
        fields = ['id', 'medecin', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'patient_data']

    def create(self, validated_data):
        medecin_obj = self.context.get('medecin')
        
        # نجبدو الـ Object تاع المريض من الـ داتا
        patient_info = validated_data.pop('patient_data')

        # البحث في جدول Patient الأصلي أو إنشاؤه إن لم يوجد
        patient_obj, created = Patient.objects.get_or_create(
            nom=patient_info['nom'],
            prenom=patient_info['prenom'],
            date_naissance=patient_info['date_naissance'],
            defaults={
                'genre': patient_info['genre'],
                'telephone': patient_info.get('telephone', '')
            }
        )

        # ربط الموعد بالطبيب والمريض الحقيقيين
        validated_data['patient'] = patient_obj
        validated_data['medecin'] = medecin_obj

        # كريي الموعد
        rdv = RendezVous.objects.create(**validated_data)
        
        # حساب رقم الطابور في الـ LiveQueue
        total_rdv_today = RendezVous.objects.filter(
            medecin=medecin_obj, 
            date_rdv=validated_data['date_rdv']
        ).count()
        
        LiveQueue.objects.create(
            rdv=rdv,
            numero_passage=total_rdv_today
        )
        
        return rdv
    
 


# 1. سيريالايزر مخصص لعرض تفاصيل الموعد مع معلومات المريض ديريكت
class RendezVousReadSerializer(serializers.ModelSerializer):
    patient = PatientMinimalSerializer(read_only=True) # يرجع تفاصيل المريض (الاسم، اللقب...)

    class Meta:
        model = RendezVous
        fields = ['id', 'patient', 'date_rdv', 'heure_rdv', 'motif', 'statut']

# 2. سيريالايزر مخصص لعرض الطابور الحي
class LiveQueueReadSerializer(serializers.ModelSerializer):
    rdv = RendezVousReadSerializer(read_only=True) # يرجع تفاصيل الموعد لي مربوط بهاد التيكيت

    class Meta:
        model = LiveQueue
        fields = ['id', 'rdv', 'numero_passage', 'etat_actuel', 'heure_entree']