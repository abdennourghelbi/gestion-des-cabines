from django.db import models
from django.conf import settings
from appointments.models import Appointment


class Depense(models.Model):
    CATEGORIE_CHOICES = [
        ('LOYER', 'Loyer'),
        ('FACTURES_ABONNEMENTS', 'Factures et Abonnements'),
        ('SALAIRES_REMUNERATIONS', 'Salaires et Rémunérations'),
        ('PROTHESISTE', 'Prothésiste / Laboratoire'),
        ('MATERIEL_CONSOMMABLES', 'Matériel et Consommables Médicaux'),
        ('IMPOTS_TAXES_COMPTABILITE', 'Impôts, Taxes et Comptabilité'),
        ('AUTRES', 'Autres'),
    ]

    titre = models.CharField(max_length=255)
    categorie = models.CharField(max_length=50, choices=CATEGORIE_CHOICES, default='AUTRES')
    montant = models.DecimalField(max_digits=12, decimal_places=2)
    date_depense = models.DateField(auto_now_add=True)
    medecin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        limit_choices_to={"role": "MEDECIN"},
        on_delete=models.CASCADE,
        related_name="depenses",
    )

    class Meta:
        ordering = ['-date_depense']
        indexes = [
            models.Index(fields=['medecin', 'date_depense']),
        ]

    def __str__(self):
        return f"{self.titre} - {self.montant} DA"


class PaiementTranche(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ('ESPECE', 'Espèce'),
        ('CARTE', 'Carte'),
        ('CHEQUE', 'Chèque'),
    ]

    appointment = models.ForeignKey(Appointment, on_delete=models.CASCADE, related_name='paiement_tranches')
    montant_verse = models.DecimalField(max_digits=10, decimal_places=2)
    date_versement = models.DateTimeField(auto_now_add=True)
    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
        default='ESPECE',
    )

    class Meta:
        ordering = ['-date_versement']

    def __str__(self):
        return f"Versement de {self.montant_verse} DA pour RDV {self.appointment.id} ({self.get_payment_method_display()})"