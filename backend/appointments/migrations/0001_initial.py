# Generated migration – consolidated to match the current DB schema exactly.
# The appointments tables already exist in the database.
# This file is meant to be fake-applied with: migrate --fake appointments 0001_initial

import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        settings.AUTH_USER_MODEL.split('.')[0] + '.' + '0001_initial'
        if False else None,  # resolved below
    ]

    # Real dependencies resolved statically:
    dependencies = [
        ('users', '0001_initial'),
    ]

    operations = [
        # ── Patient (lives in appointments app) ─────────────────────────────
        migrations.CreateModel(
            name='Patient',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nom', models.CharField(max_length=150)),
                ('prenom', models.CharField(max_length=150)),
                ('date_naissance', models.DateField()),
                ('genre', models.CharField(choices=[('M', 'Masculin'), ('F', 'Féminin'), ('O', 'Autre')], max_length=1)),
                ('telephone', models.CharField(blank=True, max_length=20)),
                ('poids', models.FloatField(blank=True, null=True)),
                ('taille', models.FloatField(blank=True, null=True)),
                ('antecedents', models.TextField(blank=True, null=True)),
            ],
        ),
        # ── Appointment ──────────────────────────────────────────────────────
        migrations.CreateModel(
            name='Appointment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date_rdv', models.DateField()),
                ('heure_rdv', models.TimeField()),
                ('motif', models.CharField(blank=True, max_length=255)),
                ('statut', models.CharField(
                    choices=[
                        ('EN_ATTENTE', 'En attente'),
                        ('PRESENT', 'Présent au cabinet'),
                        ('EN_CONSULT', 'En consultation'),
                        ('TERMINE', 'Terminé'),
                        ('ANNULE', 'Annulé'),
                    ],
                    default='EN_ATTENTE',
                    max_length=20,
                )),
                ('prix', models.DecimalField(decimal_places=2, default=0.0, max_digits=10)),
                ('est_paye', models.BooleanField(default=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('patient', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='appointments',
                    to='appointments.patient',
                )),
                ('medecin', models.ForeignKey(
                    limit_choices_to={'role': 'MEDECIN'},
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name='appointments',
                    to=settings.AUTH_USER_MODEL,
                )),
                ('secretaire', models.ForeignKey(
                    limit_choices_to={'role': 'SECRETAIRE'},
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name='created_appointments',
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                'ordering': ['date_rdv', 'heure_rdv'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='appointment',
            unique_together={('medecin', 'date_rdv', 'heure_rdv')},
        ),
        # ── LiveQueue ────────────────────────────────────────────────────────
        migrations.CreateModel(
            name='LiveQueue',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('jour', models.DateField()),
                ('numero_passage', models.PositiveIntegerField()),
                ('etat_actuel', models.CharField(
                    choices=[
                        ('EN_ATTENTE', 'En attente'),
                        ('PRESENT', 'Présent au cabinet'),
                        ('EN_CONSULT', 'En consultation'),
                        ('TERMINE', 'Terminé'),
                        ('ANNULE', 'Annulé'),
                    ],
                    default='EN_ATTENTE',
                    max_length=20,
                )),
                ('heure_entree', models.DateTimeField(default=django.utils.timezone.now)),
                ('appointment', models.OneToOneField(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='queue_entry',
                    to='appointments.appointment',
                )),
                ('medecin', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='live_queue',
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                'ordering': ['numero_passage'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='livequeue',
            unique_together={('medecin', 'jour', 'numero_passage')},
        ),
    ]
