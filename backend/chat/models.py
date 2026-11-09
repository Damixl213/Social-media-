from django.db import models
from django.contrib.auth.models import User

class DirectMessage(models.Model):
    """One-on-one chat between two users"""
    
    user1 = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='direct_chats_as_user1'
    )
    
    user2 = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='direct_chats_as_user2'
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ('user1', 'user2')
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"{self.user1.username} - {self.user2.username}"


class Message(models.Model):
    """Individual message in a direct chat"""
    
    direct_message = models.ForeignKey(
        DirectMessage,
        on_delete=models.CASCADE,
        related_name='messages'
    )
    
    sender = models.ForeignKey(
        User,
        on_delete=models.CASCADE
    )
    
    content = models.TextField(blank=True, default='')
    
    voice_note = models.FileField(
        upload_to='chat/voice_notes/',
        blank=True,
        null=True
    )
    
    is_read = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"{self.sender.username}: {self.content[:50] if self.content else '[Voice Note]'}"


class GroupChat(models.Model):
    """Group chat room"""
    
    name = models.CharField(max_length=255)
    
    creator = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_groups'
    )
    
    admins = models.ManyToManyField(
        User,
        related_name='admin_groups',
        blank=True
    )
    
    members = models.ManyToManyField(
        User,
        related_name='group_chats'
    )
    
    description = models.TextField(blank=True)
    
    group_icon = models.ImageField(
        upload_to='chat/groups/',
        blank=True,
        null=True
    )
    
    is_public = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-updated_at']
    
    def __str__(self):
        return self.name

    def is_admin(self, user):
        return user == self.creator or self.admins.filter(id=user.id).exists()


class GroupMessage(models.Model):
    """Message in a group chat"""
    
    group = models.ForeignKey(
        GroupChat,
        on_delete=models.CASCADE,
        related_name='messages'
    )
    
    sender = models.ForeignKey(
        User,
        on_delete=models.CASCADE
    )
    
    content = models.TextField(blank=True, default='')
    
    voice_note = models.FileField(
        upload_to='chat/voice_notes/',
        blank=True,
        null=True
    )
    
    is_announcement = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"{self.sender.username} in {self.group.name}: {self.content[:50] if self.content else '[Voice Note]'}"