from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ('ai_moderation', '0003_paystackpayment'),
    ]

    operations = [
        migrations.AddField(
            model_name='usersubscription',
            name='trial_start_date',
            field=models.DateTimeField(default=django.utils.timezone.now),
        ),
        migrations.AlterField(
            model_name='usersubscription',
            name='tier',
            field=models.CharField(choices=[('free', 'Free (8 queries/day)'), ('super', 'Super (Unlimited)'), ('premium', 'Premium (Unlimited & Priority)')], default='free', max_length=20),
        ),
        migrations.AddField(
            model_name='claimverification',
            name='verdict',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AddField(
            model_name='claimverification',
            name='model_used',
            field=models.CharField(default='gemini/gemini-2.5-flash', max_length=100),
        ),
        migrations.AddField(
            model_name='claimverification',
            name='grounded_sources',
            field=models.JSONField(blank=True, default=list),
        ),
    ]
