from django.db.models.signals import pre_save, post_save, post_delete
from django.dispatch import receiver
from appointments.models import Appointment, Patient
from finance.models import PaiementTranche
from users.models import ActivityLog
from core.middleware import get_current_user

def get_medecin_for_log(user, instance=None):
    if instance:
        # Try to resolve doctor from the instance
        if hasattr(instance, 'medecin') and instance.medecin:
            return instance.medecin
        if hasattr(instance, 'appointment') and instance.appointment and hasattr(instance.appointment, 'medecin'):
            return instance.appointment.medecin
    if user and not getattr(user, 'is_anonymous', False):
        if getattr(user, 'role', None) == 'SECRETAIRE' and hasattr(user, 'secretaire_profile') and user.secretaire_profile.medecin_employeur:
            return user.secretaire_profile.medecin_employeur.user
        if user.role == 'MEDECIN':
            return user
    from django.contrib.auth import get_user_model
    return get_user_model().objects.filter(role='MEDECIN').first()

# === 1. PATIENT SIGNALS ===

@receiver(post_save, sender=Patient)
def patient_saved(sender, instance, created, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.nom.upper()} {instance.prenom}"
    if created:
        ActivityLog.objects.create(
            user=user,
            medecin=medecin,
            action_type='CREATE',
            target_model='Patient',
            description=f"{user.first_name} {user.last_name} a créé le dossier du patient {patient_name}."
        )

@receiver(post_delete, sender=Patient)
def patient_deleted(sender, instance, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.nom.upper()} {instance.prenom}"
    ActivityLog.objects.create(
        user=user,
        medecin=medecin,
        action_type='DELETE',
        target_model='Patient',
        description=f"{user.first_name} {user.last_name} a supprimé le dossier du patient {patient_name}."
    )


# === 2. APPOINTMENT SIGNALS ===

@receiver(pre_save, sender=Appointment)
def appointment_pre_save(sender, instance, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    if instance.id:
        try:
            old = Appointment.objects.get(id=instance.id)
            patient_name = f"{instance.patient.nom.upper()} {instance.patient.prenom}"
            user_fullname = f"{user.first_name} {user.last_name}"

            # Check status change to ANNULE
            if old.statut != instance.statut and instance.statut == 'ANNULE':
                ActivityLog.objects.create(
                    user=user,
                    medecin=medecin,
                    action_type='CANCEL',
                    target_model='Appointment',
                    description=f"{user_fullname} a annulé le rendez-vous de {patient_name}."
                )

            # Check rescheduling
            elif (old.date_rdv != instance.date_rdv) or (old.heure_rdv != instance.heure_rdv):
                old_time = old.heure_rdv.strftime('%H:%M') if hasattr(old.heure_rdv, 'strftime') else str(old.heure_rdv)
                new_time = instance.heure_rdv.strftime('%H:%M') if hasattr(instance.heure_rdv, 'strftime') else str(instance.heure_rdv)
                ActivityLog.objects.create(
                    user=user,
                    medecin=medecin,
                    action_type='RESCHEDULE',
                    target_model='Appointment',
                    description=f"{user_fullname} a déplacé le rendez-vous de {patient_name} du {old.date_rdv} ({old_time}) au {instance.date_rdv} ({new_time})."
                )

            # Check suspicious modification of doctor fee (montant_total)
            if float(old.montant_total) != float(instance.montant_total):
                ActivityLog.objects.create(
                    user=user,
                    medecin=medecin,
                    action_type='UPDATE',
                    target_model='Appointment',
                    description=f"{user_fullname} a modifié les honoraires de consultation pour {patient_name} de {float(old.montant_total):.2f} DA à {float(instance.montant_total):.2f} DA."
                )
        except Appointment.DoesNotExist:
            pass

@receiver(post_save, sender=Appointment)
def appointment_saved(sender, instance, created, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.patient.nom.upper()} {instance.patient.prenom}"
    user_fullname = f"{user.first_name} {user.last_name}"
    
    if created:
        time_str = instance.heure_rdv.strftime('%H:%M') if hasattr(instance.heure_rdv, 'strftime') else str(instance.heure_rdv)
        ActivityLog.objects.create(
            user=user,
            medecin=medecin,
            action_type='CREATE',
            target_model='Appointment',
            description=f"{user_fullname} a programmé un rendez-vous pour {patient_name} le {instance.date_rdv} à {time_str}."
        )

@receiver(post_delete, sender=Appointment)
def appointment_deleted(sender, instance, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.patient.nom.upper()} {instance.patient.prenom}"
    user_fullname = f"{user.first_name} {user.last_name}"
    time_str = instance.heure_rdv.strftime('%H:%M') if hasattr(instance.heure_rdv, 'strftime') else str(instance.heure_rdv)
    
    ActivityLog.objects.create(
        user=user,
        medecin=medecin,
        action_type='DELETE',
        target_model='Appointment',
        description=f"{user_fullname} a supprimé le rendez-vous de {patient_name} prévu le {instance.date_rdv} à {time_str}."
    )


# === 3. PAYMENT / TRANCHE SIGNALS ===

@receiver(pre_save, sender=PaiementTranche)
def payment_pre_save(sender, instance, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    if instance.id:
        try:
            old = PaiementTranche.objects.get(id=instance.id)
            patient_name = f"{instance.appointment.patient.nom.upper()} {instance.appointment.patient.prenom}"
            user_fullname = f"{user.first_name} {user.last_name}"

            if float(old.montant_verse) != float(instance.montant_verse):
                ActivityLog.objects.create(
                    user=user,
                    medecin=medecin,
                    action_type='UPDATE',
                    target_model='PaiementTranche',
                    description=f"{user_fullname} a modifié le versement en caisse pour {patient_name} de {float(old.montant_verse):.2f} DA à {float(instance.montant_verse):.2f} DA."
                )
        except PaiementTranche.DoesNotExist:
            pass

@receiver(post_save, sender=PaiementTranche)
def payment_saved(sender, instance, created, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.appointment.patient.nom.upper()} {instance.appointment.patient.prenom}"
    user_fullname = f"{user.first_name} {user.last_name}"

    if created:
        ActivityLog.objects.create(
            user=user,
            medecin=medecin,
            action_type='CREATE',
            target_model='PaiementTranche',
            description=f"{user_fullname} a encaissé {float(instance.montant_verse):.2f} DA pour {patient_name}."
        )

@receiver(post_delete, sender=PaiementTranche)
def payment_deleted(sender, instance, **kwargs):
    user = get_current_user()
    if not user or getattr(user, 'is_anonymous', False):
        return
    medecin = get_medecin_for_log(user, instance)
    if not medecin:
        return

    patient_name = f"{instance.appointment.patient.nom.upper()} {instance.appointment.patient.prenom}"
    user_fullname = f"{user.first_name} {user.last_name}"

    ActivityLog.objects.create(
        user=user,
        medecin=medecin,
        action_type='DELETE',
        target_model='PaiementTranche',
        description=f"{user_fullname} a annulé/supprimé un versement de {float(instance.montant_verse):.2f} DA encaissé pour {patient_name}."
    )
