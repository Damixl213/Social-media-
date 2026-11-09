from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='groupchat',
            name='group_icon',
            field=models.ImageField(blank=True, null=True, upload_to='chat/groups/'),
        ),
        migrations.AddField(
            model_name='groupmessage',
            name='voice_note',
            field=models.FileField(blank=True, null=True, upload_to='chat/voice_notes/'),
        ),
        migrations.AlterField(
            model_name='groupmessage',
            name='content',
            field=models.TextField(blank=True, default=''),
        ),
        migrations.AddField(
            model_name='message',
            name='voice_note',
            field=models.FileField(blank=True, null=True, upload_to='chat/voice_notes/'),
        ),
        migrations.AlterField(
            model_name='message',
            name='content',
            field=models.TextField(blank=True, default=''),
        ),
    ]
