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
    """Individual message in a chat"""
    
    direct_message = models.ForeignKey(
        DirectMessage,
        on_delete=models.CASCADE,
        related_name='messages'
    )
    
    sender = models.ForeignKey(
        User,
        on_delete=models.CASCADE
    )
    
    content = models.TextField()
    
    is_read = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"{self.sender.username}: {self.content[:50]}"


class GroupChat(models.Model):
    """Group chat room"""
    
    name = models.CharField(max_length=255)
    
    creator = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_groups'
    )
    
    members = models.ManyToManyField(
        User,
        related_name='group_chats'
    )
    
    description = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-updated_at']
    
    def __str__(self):
        return self.name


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
    
    content = models.TextField()
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"{self.sender.username} in {self.group.name}: {self.content[:50]}"
      