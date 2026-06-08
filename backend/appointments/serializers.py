from rest_framework import serializers
from .models import Appointment, LiveQueue, Patient, Medicament, Ordonnance, PrescriptionItem


# Inline serializer using appointments.Patient (NOT patients.Patient)
# This avoids cross-app model mismatch that causes 500 errors
class PatientMinimalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = ['nom', 'prenom', 'date_naissance', 'genre', 'telephone']
        extra_kwargs = {
            'nom': {'validators': []},
            'prenom': {'validators': []},
            'date_naissance': {'validators': []},
        }


class AppointmentSerializer(serializers.ModelSerializer):
    medecin = serializers.PrimaryKeyRelatedField(read_only=True)
    secretaire = serializers.PrimaryKeyRelatedField(read_only=True)
    patient_data = PatientMinimalSerializer(write_only=True)

    class Meta:
        model = Appointment
        fields = ['id', 'medecin', 'secretaire', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'patient_data']

    def validate(self, data):
        """
        Check for slot collision BEFORE hitting the DB unique_together constraint.
        Returns a clean 400 with a field-targeted message instead of a 500 IntegrityError.
        """
        medecin = self.context.get('medecin')
        date_rdv = data.get('date_rdv')
        heure_rdv = data.get('heure_rdv')

        if medecin and date_rdv and heure_rdv:
            conflict = Appointment.objects.filter(
                medecin=medecin,
                date_rdv=date_rdv,
                heure_rdv=heure_rdv
            ).exists()
            if conflict:
                raise serializers.ValidationError({
                    "heure_rdv": [
                        "Ce créneau horaire est déjà réservé pour ce médecin. "
                        "Veuillez choisir une autre heure."
                    ]
                })
        return data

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
        return appointment


class AppointmentReadSerializer(serializers.ModelSerializer):
    patient = PatientMinimalSerializer(read_only=True)

    class Meta:
        model = Appointment
        fields = ['id', 'patient', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'montant_total']


class LiveQueueReadSerializer(serializers.ModelSerializer):
    # نرجعو الـ appointment باسم rdv للـ Frontend لتجنب المشاكل في الـ React
    rdv = AppointmentReadSerializer(source='appointment', read_only=True)

    class Meta:
        model = LiveQueue
        fields = ['id', 'rdv', 'numero_passage', 'etat_actuel', 'heure_entree']


class MedicamentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicament
        fields = ['id', 'nom', 'forme', 'dosage']

    def create(self, validated_data):
        # Associate medication with the authenticated doctor
        request = self.context.get('request')
        if request and request.user.role == 'MEDECIN':
            validated_data['medecin'] = request.user
        elif request and request.user.role == 'SECRETAIRE':
            # Secretaires can manage the list on behalf of their employer doctor
            validated_data['medecin'] = request.user.secretaire_profile.medecin_employeur.user
        else:
            raise serializers.ValidationError("Rôle non autorisé pour gérer le catalogue.")
        return super().create(validated_data)


class PrescriptionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionItem
        fields = ['id', 'medicament_nom', 'posologie']


class OrdonnanceSerializer(serializers.ModelSerializer):
    items = PrescriptionItemSerializer(many=True)

    class Meta:
        model = Ordonnance
        fields = ['id', 'patient', 'appointment', 'date_prescription', 'items']
        read_only_fields = ['id', 'date_prescription']

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        request = self.context.get('request')
        
        # Get doctor user
        if request and request.user.role == 'MEDECIN':
            doctor_user = request.user
        elif request and request.user.role == 'SECRETAIRE':
            doctor_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            raise serializers.ValidationError("Non autorisé.")

        ordonnance = Ordonnance.objects.create(medecin=doctor_user, **validated_data)
        
        for item_data in items_data:
            PrescriptionItem.objects.create(ordonnance=ordonnance, **item_data)
            
        return ordonnance