from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0003_group_admins_public_announcements'),
    ]

    operations = [
        migrations.AddField(
            model_name='groupchat',
            name='is_active',
            field=models.BooleanField(default=True),
        ),
    ]
