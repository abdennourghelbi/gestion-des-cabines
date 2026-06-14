from django.db import models
from users.models import Medecin

class Patient(models.Model):
    GENRE_CHOICES = [
        ('M', 'Masculin'),
        ('F', 'Féminin'),
    ]
    nom = models.CharField(max_length=50, db_index=True)
    prenom = models.CharField(max_length=50, db_index=True)
    date_naissance = models.DateField()
    genre = models.CharField(max_length=10, choices=GENRE_CHOICES)
    telephone = models.CharField(max_length=20, db_index=True)
    antecedents = models.TextField(blank=True)
    taille = models.IntegerField(null=True, blank=True, help_text="Taille en cm")
    poids = models.FloatField(null=True, blank=True, help_text="Poids en kg")
    date_creation = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.nom.upper()} {self.prenom}"

class Consultation(models.Model):
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name='consultations')
    medecin = models.ForeignKey(Medecin, on_delete=models.PROTECT, related_name='consultations')
    date_consultation = models.DateTimeField(auto_now_add=True)
    symptomes = models.TextField()
    diagnostic = models.TextField()
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"Consultation de {self.patient} le {self.date_consultation.strftime('%d/%m/%Y')}"

class Ordonnance(models.Model):
    consultation = models.OneToOneField(Consultation, on_delete=models.CASCADE, related_name='ordonnance')
    medicaments = models.JSONField() 

    def __str__(self):
        return f"Ordonnance pour {self.consultation.patient}"