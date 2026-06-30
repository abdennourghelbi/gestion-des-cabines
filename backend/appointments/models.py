from django.db import models, transaction
from django.utils import timezone
from django.conf import settings
from django.core.validators import RegexValidator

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
    telephone = models.CharField(
        max_length=20, 
        validators=[RegexValidator(regex=r'^\d{10}$', message='Le numéro de téléphone doit contenir exactement 10 chiffres.')],
        blank=True
    )
    poids = models.FloatField(null=True, blank=True)
    taille = models.FloatField(null=True, blank=True)
    antecedents = models.TextField(blank=True, null=True)
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='patients',
        limit_choices_to={'role': 'MEDECIN'}
    )

    def __str__(self):
        return f"{self.nom} {self.prenom}"


class Appointment(models.Model):
    """Rendez‑vous d'un patient avec un médecin."""
    class Status(models.TextChoices):
        EN_ATTENTE      = "EN_ATTENTE",   "En attente"          # مبرمج برك
        PRESENT         = "PRESENT",      "Présent au cabinet"  # وصل للعيادة (يبان عند الطبيب)
        EN_CONSULT      = "EN_CONSULT",   "En consultation"     # دخل لداخل عند الطبيب
        TERMINE         = "TERMINE",      "Terminé"             # كمل الفحص وبان عند السيكريتيرة باش تخلصو
        PENDING_PAYMENT = "PENDING_PAYMENT", "En attente de paiement"
        PAID            = "PAID",         "Payé"
        ARCHIVED        = "ARCHIVED",     "Archivé dans l'historique"
        ANNULE          = "ANNULE",       "Annulé"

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
    montant_total = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date_rdv", "heure_rdv"]
        indexes = [
            models.Index(fields=['medecin', 'date_rdv', 'statut']),
            models.Index(fields=['patient', 'date_rdv']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["medecin", "date_rdv", "heure_rdv"],
                condition=~models.Q(statut="ANNULE"),
                name="unique_active_appointment_slot"
            ),
            models.UniqueConstraint(
                fields=["medecin", "date_rdv"],
                condition=models.Q(statut="EN_CONSULT"),
                name="unique_consult_appointment_per_doctor_per_day"
            )
        ]

    def clean(self):
        super().clean()
        from django.core.exceptions import ValidationError
        if self.statut == self.Status.EN_CONSULT:
            existing = Appointment.objects.filter(
                medecin=self.medecin,
                date_rdv=self.date_rdv,
                statut=self.Status.EN_CONSULT
            ).exclude(pk=self.pk)
            if existing.exists():
                raise ValidationError({"statut": "Le médecin a déjà un patient en consultation."})

    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)

    @property
    def montant_paye(self):
        # Utilisation de l'annotation si elle est présente pour éviter le N+1
        if hasattr(self, 'annotated_montant_paye'):
            return self.annotated_montant_paye or 0.00
            
        # Si prefetch_related est utilisé, on calcule la somme en mémoire pour éviter le N+1
        if hasattr(self, '_prefetched_objects_cache') and 'paiement_tranches' in self._prefetched_objects_cache:
            return sum((t.montant_verse for t in self.paiement_tranches.all()), 0.00)
            
        from django.db.models import Sum
        total = self.paiement_tranches.aggregate(total=Sum('montant_verse'))['total']
        return total if total else 0.00

    @property
    def reste_a_payer(self):
        return float(self.montant_total) - float(self.montant_paye)

    def __str__(self):
        return f"{self.patient} – {self.medecin} – {self.date_rdv} {self.heure_rdv}"


class LiveQueue(models.Model):
    """Entrée de la file d'attente du jour pour un médecin."""
    appointment = models.OneToOneField(Appointment, on_delete=models.CASCADE, related_name="queue_entry")
    medecin = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="live_queue")
    jour = models.DateField()  # jour du rendez‑vous (date_rdv)
    numero_passage = models.PositiveIntegerField()
    heure_entree = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["numero_passage"]
        unique_together = ("medecin", "jour", "numero_passage")

    def __str__(self):
        return f"{self.medecin} – {self.jour} – N°{self.numero_passage}"


class Medicament(models.Model):
    """Doctor's personal catalog of standard medications."""
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.CASCADE,
        related_name="catalog_medications"
    )
    nom = models.CharField(max_length=200)
    forme = models.CharField(max_length=100, blank=True)  # E.g., Tablet, Syrup, Capsule
    dosage = models.CharField(max_length=100, blank=True)  # E.g., 500mg, 1g, 5ml

    class Meta:
        ordering = ["nom"]
        unique_together = ("medecin", "nom", "forme", "dosage")

    def __str__(self):
        return f"{self.nom} {self.forme} {self.dosage}".strip()


class Ordonnance(models.Model):
    """Prescription linked to a patient, a doctor, and optionally an appointment."""
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="ordonnances")
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.CASCADE,
        related_name="prescribed_ordonnances"
    )
    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ordonnances"
    )
    date_prescription = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-date_prescription"]

    def __str__(self):
        return f"Ordonnance de {self.patient} le {self.date_prescription.strftime('%d/%m/%Y')}"


class PrescriptionItem(models.Model):
    """Specific line item within a prescription."""
    ordonnance = models.ForeignKey(Ordonnance, on_delete=models.CASCADE, related_name="items")
    medicament_nom = models.CharField(max_length=255)  # Stored as text to allow manually typed freestyle entries
    posologie = models.CharField(max_length=255)  # E.g., "1 comp 3 fois par jour pendant 5 jours"

    def __str__(self):
        return f"{self.medicament_nom} - {self.posologie}"


class Analyse(models.Model):
    """Doctor's personal catalog of standard analyses."""
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.CASCADE,
        related_name="catalog_analyses"
    )
    nom = models.CharField(max_length=200)

    class Meta:
        ordering = ["nom"]
        unique_together = ("medecin", "nom")

    def __str__(self):
        return self.nom


class AnalyseItem(models.Model):
    """Specific analysis line item within a prescription."""
    ordonnance = models.ForeignKey(Ordonnance, on_delete=models.CASCADE, related_name="analyses_items")
    analyse_nom = models.CharField(max_length=255)

    def __str__(self):
        return self.analyse_nom


class Consultation(models.Model):
    """Observation / Compte-rendu clinique for a patient."""
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="consultations")
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="performed_consultations"
    )
    date_consultation = models.DateField(default=timezone.now)
    observation = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_consultation", "-created_at"]

    def __str__(self):
        return f"Consultation de {self.patient} le {self.date_consultation}"


class ConsultationMetric(models.Model):
    """Medical metrics (vital signs) recorded during a consultation."""
    consultation = models.ForeignKey(Consultation, on_delete=models.CASCADE, related_name="metrics")
    label = models.CharField(max_length=255)
    value = models.FloatField()
    unit = models.CharField(max_length=50, blank=True, null=True)

    def __str__(self):
        return f"{self.label}: {self.value} {self.unit or ''}"