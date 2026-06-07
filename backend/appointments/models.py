from django.db import models, transaction
from django.utils import timezone
from django.conf import settings

class Patient(models.Model):
    """Simple patient model – can be expanded later"""
    nom = models.CharField(max_length=150)
    prenom = models.CharField(max_length=150)
    date_naissance = models.DateField()
    genre = models.CharField(max_length=1, choices=[
        ("M", "Masculin"),
        ("F", "Féminin"),
        ("O", "Autre"),
    ])
    telephone = models.CharField(max_length=20, blank=True)
    poids = models.FloatField(null=True, blank=True)
    taille = models.FloatField(null=True, blank=True)
    antecedents = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.nom} {self.prenom}"


class Appointment(models.Model):
    """Rendez‑vous d'un patient avec un médecin."""
    class Status(models.TextChoices):
        EN_ATTENTE   = "EN_ATTENTE",   "En attente"          # مبرمج برك
        PRESENT      = "PRESENT",      "Présent au cabinet"  # وصل للعيادة (يبان عند الطبيب)
        EN_CONSULT   = "EN_CONSULT",   "En consultation"     # دخل لداخل عند الطبيب
        TERMINE      = "TERMINE",      "Terminé"             # كمل الفحص وبان عند السيكريتيرة باش تخلصو
        ANNULE       = "ANNULE",       "Annulé"

    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="appointments")
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.PROTECT,
        related_name="appointments",
    )
    secretaire = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "SECRETAIRE"},
        on_delete=models.PROTECT,
        related_name="created_appointments",
    )
    date_rdv = models.DateField()
    heure_rdv = models.TimeField()
    motif = models.CharField(max_length=255, blank=True)
    statut = models.CharField(max_length=20, choices=Status.choices, default=Status.EN_ATTENTE)
    
    # الخانة لي يعمرها الطبيب كي يكمل الفحص
    prix = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    est_paye = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date_rdv", "heure_rdv"]
        unique_together = ("medecin", "date_rdv", "heure_rdv")

    def __str__(self):
        return f"{self.patient} – {self.medecin} – {self.date_rdv} {self.heure_rdv}"


class LiveQueue(models.Model):
    """Entrée de la file d'attente du jour pour un médecin."""
    appointment = models.OneToOneField(Appointment, on_delete=models.CASCADE, related_name="queue_entry")
    medecin = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="live_queue")
    jour = models.DateField()  # jour du rendez‑vous (date_rdv)
    numero_passage = models.PositiveIntegerField()
    etat_actuel = models.CharField(max_length=20, choices=Appointment.Status.choices, default=Appointment.Status.EN_ATTENTE)
    heure_entree = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["numero_passage"]
        unique_together = ("medecin", "jour", "numero_passage")

    def __str__(self):
        return f"{self.medecin} – {self.jour} – N°{self.numero_passage}"