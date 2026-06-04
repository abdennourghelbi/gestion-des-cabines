from django.db import models
from users.models import Medecin
from patients.models import Patient
#rendez-vous model
class RendezVous(models.Model):
    STATUT_CHOICES = [
        ('En attente', 'En attente'),
        ('Présent', 'Présent'),
        ('Annulé', 'Annulé'),
        ('Terminé', 'Terminé'),
    ]
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='rendezvous')
    medecin = models.ForeignKey(Medecin, on_delete=models.CASCADE, related_name='rendezvous')
    date_rdv = models.DateField()
    heure_rdv = models.TimeField()
    motif = models.CharField(max_length=100)
    statut = models.CharField(max_length=20, choices=STATUT_CHOICES, default='En attente')

    def __str__(self):
        return f"RDV de {self.patient} le {self.date_rdv} à {self.heure_rdv}"

class LiveQueue(models.Model):
    ETAT_CHOICES = [
        ('En attente', 'En attente'),
        ('Chez le médecin', 'Chez le médecin'),
        ('Terminé', 'Terminé'),
    ]
    rdv = models.OneToOneField(RendezVous, on_delete=models.CASCADE, related_name='queue_item')
    numero_passage = models.IntegerField()
    etat_actuel = models.CharField(max_length=30, choices=ETAT_CHOICES, default='En attente')
    heure_entree = models.TimeField(null=True, blank=True)

    def __str__(self):
        return f"Ticket N°{self.numero_passage} - {self.etat_actuel}"
