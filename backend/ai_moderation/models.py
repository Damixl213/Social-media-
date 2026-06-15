from django.db import models
from django.contrib.auth.models import User
from posts.models import Post
from comments.models import Comment


class PostModeration(models.Model):
    """Store moderation results for posts"""
    
    post = models.OneToOneField(
        Post,
        on_delete=models.CASCADE,
        related_name='moderation'
    )
    
    # Fake news detection
    is_fake_news = models.BooleanField(default=False)
    fake_news_score = models.FloatField(default=0.0)  # 0-1 (1 = likely fake)
    
    # Credibility score
    credibility_score = models.FloatField(default=0.5)  # 0-1 (1 = credible)
    
    # Content flags
    contains_misinformation = models.BooleanField(default=False)
    contains_hate_speech = models.BooleanField(default=False)
    contains_spam = models.BooleanField(default=False)
    
    # Moderation status
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending Review'),
            ('approved', 'Approved'),
            ('flagged', 'Flagged'),
            ('rejected', 'Rejected'),
        ],
        default='pending'
    )
    
    reason = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Moderation for Post {self.post.id}"


class CommentModeration(models.Model):
    """Store moderation results for comments"""
    
    comment = models.OneToOneField(
        Comment,
        on_delete=models.CASCADE,
        related_name='moderation'
    )
    
    # Toxicity detection
    toxicity_score = models.FloatField(default=0.0)  # 0-1 (1 = toxic)
    is_toxic = models.BooleanField(default=False)
    
    # Content flags
    contains_hate_speech = models.BooleanField(default=False)
    contains_spam = models.BooleanField(default=False)
    contains_profanity = models.BooleanField(default=False)
    
    # Moderation status
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending Review'),
            ('approved', 'Approved'),
            ('flagged', 'Flagged'),
            ('rejected', 'Rejected'),
        ],
        default='pending'
    )
    
    reason = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Moderation for Comment {self.comment.id}"


class UserSubscription(models.Model):
    """Track user subscription status for AI bot"""
    
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='ai_subscription'
    )
    
    # Subscription tier
    TIER_CHOICES = [
        ('free', 'Free (5 prompts/month)'),
        ('premium', 'Premium (Unlimited)'),
    ]
    tier = models.CharField(max_length=20, choices=TIER_CHOICES, default='free')
    
    # Usage tracking
    prompts_used_this_month = models.IntegerField(default=0)
    last_reset = models.DateTimeField(auto_now_add=True)
    
    # Premium subscription
    is_premium = models.BooleanField(default=False)
    premium_until = models.DateTimeField(null=True, blank=True)  # Expiry date
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.user.username} - {self.tier}"
    
    def can_use_bot(self):
        """Check if user can use bot (has prompts left or is premium)"""
        if self.is_premium:
            from datetime import datetime
            from django.utils import timezone
            if self.premium_until and self.premium_until > timezone.now():
                return True
        return self.prompts_used_this_month < 5


class ClaimVerification(models.Model):
    """Store user queries and AI responses for fact-checking"""
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='claim_verifications'
    )
    
    # User's query
    claim = models.TextField()
    
    # AI Response
    is_fake = models.BooleanField(default=False)
    confidence_score = models.FloatField(default=0.0)  # 0-1
    explanation = models.TextField()  # Detailed explanation
    sources = models.TextField(blank=True)  # Suggested sources/references
    category = models.CharField(
        max_length=50,
        choices=[
            ('misinformation', 'Misinformation'),
            ('conspiracy', 'Conspiracy Theory'),
            ('unverified', 'Unverified Claim'),
            ('legitimate', 'Legitimate Information'),
            ('partially_true', 'Partially True'),
        ],
        default='unverified'
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.user.username}: {self.claim[:50]}"


class PaystackPayment(models.Model):
    """Track Paystack payment transactions"""
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='paystack_payments'
    )
    
    # Payment details
    amount = models.IntegerField()  # Amount in Naira (NGN)
    reference = models.CharField(max_length=100, unique=True)  # Paystack reference
    
    # Payment status
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('success', 'Success'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    
    # Payment info
    authorization_url = models.URLField(blank=True)  # URL for user to pay
    access_code = models.CharField(max_length=100, blank=True)
    
    # Subscription details
    subscription_duration_days = models.IntegerField(default=30)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"{self.user.username} - {self.amount} NGN - {self.status}"