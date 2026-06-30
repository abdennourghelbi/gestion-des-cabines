from rest_framework import serializers
from .models import Patient

class PatientMinimalSerializer(serializers.ModelSerializer):
    class Meta:
        model = Patient
        fields = ['nom', 'prenom', 'date_naissance', 'genre', 'telephone', 'taille', 'poids']
        extra_kwargs = {
            'nom': {'validators': []},      # نحينا الـ Unique validators باش ما يتبلوكاش الـ JSON
            'prenom': {'validators': []},   # كي نحوسو على مريض ديجا مسجل
            'date_naissance': {'validators': []}
        }