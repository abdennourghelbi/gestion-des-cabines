# Migration to add all columns that exist in the model but were missing from the DB
# because 0001_initial was fake-applied against an older schema.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('appointments', '0001_initial'),
    ]

    operations = [
        # ── appointments_appointment: add est_paye ───────────────────────────
        migrations.AddField(
            model_name='appointment',
            name='est_paye',
            field=models.BooleanField(default=False),
        ),

        # ── appointments_patient: add poids, taille, antecedents ────────────
        migrations.AddField(
            model_name='patient',
            name='poids',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='patient',
            name='taille',
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='patient',
            name='antecedents',
            field=models.TextField(blank=True, null=True),
        ),
    ]
