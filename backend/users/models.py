from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone

from django.db.models.signals import post_save
from django.dispatch import receiver
from phonenumber_field.modelfields import PhoneNumberField
from datetime import timedelta


class Interest(models.Model):

    name = models.CharField(
        max_length=100,
        unique=True
    )

    def __str__(self):
        return self.name


class Profile(models.Model):

    GENDER_CHOICES = (
        ('Male', 'Male'),
        ('Female', 'Female'),
        ('Other', 'Other'),
    )

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE
    )

    first_name = models.CharField(
        max_length=100,
        blank=True
    )

    last_name = models.CharField(
        max_length=100,
        blank=True
    )

    date_of_birth = models.DateField(
        null=True,
        blank=True
    )

    gender = models.CharField(
        max_length=20,
        choices=GENDER_CHOICES,
        blank=True
    )

    phone_number = PhoneNumberField(
        unique=True,
        null=True,
        blank=True
    )

    country = models.CharField(
        max_length=100,
        blank=True
    )

    bio = models.TextField(blank=True)

    profile_picture = models.ImageField(
        upload_to='profiles/',
        blank=True,
        null=True
    )

    followers = models.ManyToManyField(
        User,
        related_name='following',
        blank=True
    )

    interests = models.ManyToManyField(
        Interest,
        blank=True
    )

    # Comment moderation and restriction fields
    comment_restricted_until = models.DateTimeField(
        null=True,
        blank=True
    )
    offensive_comments_count = models.IntegerField(
        default=0
    )

    is_private = models.BooleanField(
        default=False
    )

    def is_comment_restricted(self):
        """Check if user is temporarily blocked from commenting"""
        if self.comment_restricted_until and self.comment_restricted_until > timezone.now():
            remaining_seconds = int((self.comment_restricted_until - timezone.now()).total_seconds())
            return True, remaining_seconds
        return False, 0

    def total_followers(self):
        return self.followers.count()

    def total_following(self):
        return self.user.following.count()

    def __str__(self):
        return self.user.username


class Notification(models.Model):
    """Model to track user notifications"""

    NOTIFICATION_TYPES = (
        ('like', 'Like'),
        ('comment', 'Comment'),
        ('follow', 'Follow'),
        ('repost', 'Repost'),
        ('group_invite', 'Group Invite'),
        ('group_tag', 'Group Tag'),
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='notifications'
    )

    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPES
    )

    actor = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='actions',
        help_text="User who triggered the notification"
    )

    post = models.ForeignKey(
        'posts.Post',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )

    comment = models.ForeignKey(
        'comments.Comment',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )

    group = models.ForeignKey(
        'chat.GroupChat',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )

    invitation_status = models.CharField(
        max_length=20,
        default='pending',
        choices=(
            ('pending', 'Pending'),
            ('accepted', 'Accepted'),
            ('declined', 'Declined')
        )
    )

    is_read = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['user', 'is_read']),
        ]

    def __str__(self):
        return f"{self.actor.username} - {self.notification_type} on {self.user.username}"

    def get_content(self):
        """Generate notification content text"""
        if self.notification_type == 'like':
            return f"{self.actor.username} liked your post"
        elif self.notification_type == 'comment':
            return f"{self.actor.username} commented on your post"
        elif self.notification_type == 'follow':
            return f"{self.actor.username} followed you"
        elif self.notification_type == 'repost':
            return f"{self.actor.username} reposted your post"
        elif self.notification_type == 'group_invite':
            grp_name = self.group.name if self.group else 'a group'
            return f"{self.actor.username} invited you to join '{grp_name}'"
        elif self.notification_type == 'group_tag':
            grp_name = self.group.name if self.group else 'the group'
            return f"{self.actor.username} tagged @everyone in '{grp_name}'"
        return "New notification"


class NotificationSettings(models.Model):
    """User notification preferences"""

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='notification_settings'
    )

    email_on_like = models.BooleanField(default=True)
    email_on_comment = models.BooleanField(default=True)
    email_on_follow = models.BooleanField(default=True)
    email_on_repost = models.BooleanField(default=True)

    in_app_notifications = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Notification settings for {self.user.username}"


class PasswordResetOTP(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="password_reset_otps"
    )
    otp = models.CharField(max_length=6)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def is_valid(self):
        return not self.used and timezone.now() < self.expires_at

    def __str__(self):
        return f"{self.user.username} - {self.otp}"


class AccountAppeal(models.Model):
    APPEAL_STATUS = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="appeals"
    )
    email = models.EmailField()
    username = models.CharField(max_length=150)
    message = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=APPEAL_STATUS,
        default='pending'
    )
    admin_notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Appeal from {self.username} ({self.status})"


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):

    if created:
        Profile.objects.create(user=instance)
        NotificationSettings.objects.create(user=instance)


@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):

    instance.profile.save()
