from django.db import models
from patients.models import Patient, Consultation

class Paiement(models.Model):
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name='paiements')
    consultation = models.OneToOneField(Consultation, on_delete=models.SET_NULL, null=True, blank=True, related_name='paiement')
    montant = models.DecimalField(max_digits=10, decimal_places=2)
    date_paiement = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Paiement de {self.montant} DA par {self.patient}"