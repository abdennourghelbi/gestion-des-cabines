from rest_framework import serializers
from .models import Appointment, LiveQueue, Patient, Medicament, Ordonnance, PrescriptionItem, Consultation, Analyse, AnalyseItem, ConsultationMetric

class AnalyseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Analyse
        fields = ['id', 'nom']

    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.role == 'MEDECIN':
            validated_data['medecin'] = request.user
        elif request and request.user.role == 'SECRETAIRE':
            validated_data['medecin'] = request.user.secretaire_profile.medecin_employeur.user
        else:
            raise serializers.ValidationError("Rôle non autorisé pour gérer le catalogue.")
        return super().create(validated_data)

class AnalyseItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnalyseItem
        fields = ['id', 'analyse_nom']

class ConsultationMetricSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConsultationMetric
        fields = ['id', 'label', 'value', 'unit']

class ConsultationSerializer(serializers.ModelSerializer):
    metrics = ConsultationMetricSerializer(many=True, required=False)

    class Meta:
        model = Consultation
        fields = ['id', 'patient', 'medecin', 'date_consultation', 'observation', 'created_at', 'metrics']
        read_only_fields = ['medecin', 'created_at']

    def create(self, validated_data):
        metrics_data = validated_data.pop('metrics', [])
        consultation = Consultation.objects.create(**validated_data)
        for metric_data in metrics_data:
            ConsultationMetric.objects.create(consultation=consultation, **metric_data)
        return consultation

# Minimal Patient Serializer to avoid cross-app model mismatches
class PatientMinimalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = ['id', 'nom', 'prenom', 'date_naissance', 'genre', 'telephone', 'taille', 'poids']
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
            ).exclude(statut='ANNULE').exists()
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

        nom = patient_info['nom']
        prenom = patient_info['prenom']

        # Look up existing patient belonging to THIS doctor only (isolation)
        patient_obj = Patient.objects.filter(
            nom__iexact=nom,
            prenom__iexact=prenom,
            doctor=medecin_obj
        ).first()

        if not patient_obj:
            # Create a new patient and stamp the doctor
            patient_obj = Patient.objects.create(
                nom=nom,
                prenom=prenom,
                date_naissance=patient_info.get('date_naissance'),
                genre=patient_info.get('genre'),
                telephone=patient_info.get('telephone', ''),
                doctor=medecin_obj
            )
        else:
            new_phone = patient_info.get('telephone', '').strip()
            if new_phone and patient_obj.telephone != new_phone:
                patient_obj.telephone = new_phone
                patient_obj.save(update_fields=['telephone'])

        validated_data['patient'] = patient_obj
        validated_data['medecin'] = medecin_obj
        validated_data['secretaire'] = secretaire_obj

        appointment = Appointment.objects.create(**validated_data)
        return appointment


class AppointmentReadSerializer(serializers.ModelSerializer):
    patient = PatientMinimalSerializer(read_only=True)

    class Meta:
        model = Appointment
        fields = ['id', 'patient', 'date_rdv', 'heure_rdv', 'motif', 'statut', 'montant_total', 'montant_paye', 'reste_a_payer']


class LiveQueueReadSerializer(serializers.ModelSerializer):
    # نرجعو الـ appointment باسم rdv للـ Frontend لتجنب المشاكل في الـ React
    rdv = AppointmentReadSerializer(source='appointment', read_only=True)
    etat_actuel = serializers.CharField(source='appointment.statut', read_only=True)

    class Meta:
        model = LiveQueue
        fields = ['id', 'rdv', 'numero_passage', 'etat_actuel', 'heure_entree']


class MedicamentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicament
        fields = ['id', 'nom', 'forme', 'dosage']

    def create(self, validated_data):
        request = self.context.get('request')
        if request and request.user.role == 'MEDECIN':
            validated_data['medecin'] = request.user
        elif request and request.user.role == 'SECRETAIRE':
            validated_data['medecin'] = request.user.secretaire_profile.medecin_employeur.user
        else:
            raise serializers.ValidationError("Rôle non autorisé pour gérer le catalogue.")
        return super().create(validated_data)


class PrescriptionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionItem
        fields = ['id', 'medicament_nom', 'posologie']

# ordonnance serializer
class OrdonnanceSerializer(serializers.ModelSerializer):
    items = PrescriptionItemSerializer(many=True)
    analyses_items = AnalyseItemSerializer(many=True, required=False)

    class Meta:
        model = Ordonnance
        fields = ['id', 'patient', 'appointment', 'date_prescription', 'items', 'analyses_items']
        read_only_fields = ['id', 'date_prescription']

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        analyses_items_data = validated_data.pop('analyses_items', [])
        request = self.context.get('request')
        
        if request and request.user.role == 'MEDECIN':
            doctor_user = request.user
        elif request and request.user.role == 'SECRETAIRE':
            doctor_user = request.user.secretaire_profile.medecin_employeur.user
        else:
            raise serializers.ValidationError("Non autorisé.")

        ordonnance = Ordonnance.objects.create(medecin=doctor_user, **validated_data)
        
        for item_data in items_data:
            PrescriptionItem.objects.create(ordonnance=ordonnance, **item_data)
            
        for analyse_data in analyses_items_data:
            AnalyseItem.objects.create(ordonnance=ordonnance, **analyse_data)
            
        return ordonnance