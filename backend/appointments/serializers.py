from rest_framework import serializers
from .models import Appointment, LiveQueue, Patient
from patients.serializers import PatientMinimalSerializer

class AppointmentSerializer(serializers.ModelSerializer):
    medecin = serializers.PrimaryKeyRelatedField(read_only=True)
    secretaire = serializers.PrimaryKeyRelatedField(read_only=True)
    patient_data = PatientMinimalSerializer(write_only=True)

    class Meta:
        model = Appointment
        fields = ['id', 'medecin', 'secretaire', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'patient_data']

    def create(self, validated_data):
        medecin_obj = self.context.get('medecin')
        secretaire_obj = self.context.get('secretaire')
        patient_info = validated_data.pop('patient_data')

        # البحث أو إنشاء مريض جديد
        patient_obj, created = Patient.objects.get_or_create(
            nom=patient_info['nom'],
            prenom=patient_info['prenom'],
            date_naissance=patient_info['date_naissance'],
            defaults={
                'genre': patient_info['genre'],
                'telephone': patient_info.get('telephone', '')
            }
        )

        validated_data['patient'] = patient_obj
        validated_data['medecin'] = medecin_obj
        validated_data['secretaire'] = secretaire_obj

        appointment = Appointment.objects.create(**validated_data)
        
        # حساب الترتيب التلقائي في الـ LiveQueue
        total_rdv_today = Appointment.objects.filter(
            medecin=medecin_obj, 
            date_rdv=validated_data['date_rdv']
        ).count()
        
        LiveQueue.objects.create(
            appointment=appointment,
            medecin=medecin_obj,
            jour=validated_data['date_rdv'],
            numero_passage=total_rdv_today,
            etat_actuel=appointment.statut
        )
        
        return appointment


class AppointmentReadSerializer(serializers.ModelSerializer):
    patient = PatientMinimalSerializer(read_only=True)

    class Meta:
        model = Appointment
        fields = ['id', 'patient', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'prix']


class LiveQueueReadSerializer(serializers.ModelSerializer):
    # نرجعو الـ appointment باسم rdv للـ Frontend لتجنب المشاكل في الـ React
    rdv = AppointmentReadSerializer(source='appointment', read_only=True)

    class Meta:
        model = LiveQueue
        fields = ['id', 'rdv', 'numero_passage', 'etat_actuel', 'heure_entree']