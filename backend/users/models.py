from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("L'adresse email est obligatoire")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'MEDECIN')
        return self.create_user(email, password, **extra_fields)

class User(AbstractUser):
    username = None
    email = models.EmailField(unique=True, db_index=True)
    
    ROLE_CHOICES = [
        ('MEDECIN', 'Médecin'),
        ('SECRETAIRE', 'Secrétaire'),
    ]
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    telephone = models.CharField(max_length=20, null=True, blank=True)
    
    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.role})"

class Medecin(models.Model):
    

    
    #Enumeration
    class SpecialiteChoices(models.TextChoices):
        GENERALISTE = 'GENERALISTE', 'Médecine Générale'
        CARDIOLOGIE = 'CARDIOLOGIE', 'Cardiologie'
        DERMATOLOGIE = 'DERMATOLOGIE', 'Dermatologie'
        OPHTALMOLOGIE = 'OPHTALMOLOGIE', 'Ophtalmologie'
        PEDIATRIE = 'PEDIATRIE', 'Pédiatrie'
        GYNECOLOGIE = 'GYNECOLOGIE', 'Gynécologie-Obstétrique'
        ORTHOPEDIE = 'ORTHOPEDIE', 'Orthopédie'
        GASTRO_ENTEROLOGIE = 'GASTRO_ENTEROLOGIE', 'Gastro-entérologie'
        ENDOCRINOLOGIE = 'ENDOCRINOLOGIE', 'Endocrinologie'
        PSYCHIATRIE = 'PSYCHIATRIE', 'Psychiatrie'
        NEUROLOGIE = 'NEUROLOGIE', 'Neurologie'
        UROLOGIE = 'UROLOGIE', 'Urologie'
        ORL = 'ORL', 'Oto-rhino-laryngologie (ORL)'
        DENTISTE = 'DENTISTE', 'Chirurgie Dentaire'
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='medecin_profile')
    photo_profile = models.ImageField(upload_to='profiles/', null=True, blank=True)
    specialite = models.CharField(max_length=100)       
    nom_cabinet = models.CharField(max_length=150)     
    adresse_cabinet = models.CharField(max_length=255) 
    tarif_consultation = models.DecimalField(max_digits=10, decimal_places=2, default=0.0)

    def __str__(self):
        return f"Dr. {self.user.last_name} - {self.specialite}"

class Secretaire(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='secretaire_profile')
    medecin_employeur = models.ForeignKey(Medecin, on_delete=models.CASCADE, related_name='secretaires') 

    def __str__(self):
        return f"Secrétaire {self.user.first_name} (Chez {self.medecin_employeur})"


class ActivityLog(models.Model):
    ACTION_CHOICES = [
        ('CREATE', 'Création'),
        ('UPDATE', 'Modification'),
        ('DELETE', 'Suppression'),
        ('CANCEL', 'Annulation'),
        ('RESCHEDULE', 'Report'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='activities')
    medecin = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cabinet_activities')
    action_type = models.CharField(max_length=50, choices=ACTION_CHOICES)
    target_model = models.CharField(max_length=100) # e.g. Appointment, Patient, PaiementTranche, Depense
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['medecin', 'created_at', 'action_type']),
        ]

    def __str__(self):
        return f"{self.user} - {self.action_type} - {self.created_at}"

