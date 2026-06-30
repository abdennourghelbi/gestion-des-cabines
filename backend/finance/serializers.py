from rest_framework import serializers
from .models import Depense, PaiementTranche

class DepenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Depense
        fields = ['id', 'titre', 'categorie', 'montant', 'date_depense', 'medecin']
        read_only_fields = ['medecin', 'date_depense']

class PaiementTrancheSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaiementTranche
        fields = ['id', 'appointment', 'montant_verse', 'date_versement']
