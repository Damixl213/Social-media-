import sqlite3
from pathlib import Path
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from django.conf import settings
from datetime import timedelta
from posts.models import Post
from comments.models import Comment


def _ensure_sqlite_columns():
    """Auto-repair SQLite database columns if missing"""
    try:
        db_path = settings.DATABASES.get('default', {}).get('NAME')
        if db_path and Path(db_path).exists():
            conn = sqlite3.connect(str(db_path))
            cur = conn.cursor()
            
            cur.execute("PRAGMA table_info(ai_moderation_claimverification)")
            cols = [c[1] for c in cur.fetchall()]
            if cols:
                if 'verdict' not in cols:
                    cur.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN verdict TEXT DEFAULT ''")
                if 'model_used' not in cols:
                    cur.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN model_used VARCHAR(100) DEFAULT 'gemini/gemini-3.6-flash'")
                if 'grounded_sources' not in cols:
                    cur.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN grounded_sources JSON DEFAULT '[]'")
                if 'media_url' not in cols:
                    cur.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN media_url TEXT DEFAULT ''")
                if 'media_type' not in cols:
                    cur.execute("ALTER TABLE ai_moderation_claimverification ADD COLUMN media_type VARCHAR(20) DEFAULT 'text'")
            
            cur.execute("PRAGMA table_info(ai_moderation_usersubscription)")
            sub_cols = [c[1] for c in cur.fetchall()]
            if sub_cols and 'trial_start_date' not in sub_cols:
                cur.execute("ALTER TABLE ai_moderation_usersubscription ADD COLUMN trial_start_date DATETIME")
            
            conn.commit()
            conn.close()
    except Exception:
        pass

# Run on model definition import
_ensure_sqlite_columns()


class PostModeration(models.Model):
    """Store moderation results for posts"""
    
    post = models.OneToOneField(
        Post,
        on_delete=models.CASCADE,
        related_name='post_moderation'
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
    """Track user subscription status for AI Fact-Checking and Bot features"""
    
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='ai_subscription'
    )
    
    # Subscription tiers: free, super, premium
    TIER_CHOICES = [
        ('free', 'Free (8 queries/day)'),
        ('super', 'Super (Unlimited)'),
        ('premium', 'Premium (Unlimited & Priority)'),
    ]
    tier = models.CharField(max_length=20, choices=TIER_CHOICES, default='free')
    trial_start_date = models.DateTimeField(default=timezone.now)
    
    # Usage tracking
    prompts_used_this_month = models.IntegerField(default=0)
    last_reset = models.DateTimeField(auto_now_add=True)
    
    # Premium subscription
    is_premium = models.BooleanField(default=False)
    premium_until = models.DateTimeField(null=True, blank=True)  # Expiry date
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    @property
    def is_trial_expired(self):
        """Evaluates to True if current time is greater than trial_start_date + 30 days"""
        if not self.trial_start_date:
            return False
        return timezone.now() > (self.trial_start_date + timedelta(days=30))

    def __str__(self):
        return f"{self.user.username} - {self.tier} (Trial Expired: {self.is_trial_expired})"
    
    def can_use_bot(self):
        """Check if user can use bot (has prompts left or is premium/super)"""
        if self.is_premium or self.tier in ['super', 'premium']:
            if self.premium_until and self.premium_until > timezone.now():
                return True
            if self.tier in ['super', 'premium']:
                return True
        if self.is_trial_expired:
            return False
        return True


class ClaimVerification(models.Model):
    """Store user queries, grounded sources, LLM model routing, and AI verdicts for fact-checking"""
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='claim_verifications'
    )
    
    # User's query & multimodal media
    claim = models.TextField(blank=True, default='')
    media_url = models.TextField(blank=True, default='')
    media_type = models.CharField(
        max_length=20,
        choices=[
            ('text', 'Text'),
            ('image', 'Image'),
            ('video', 'Video'),
            ('audio', 'Audio'),
        ],
        default='text'
    )
    
    # AI Response & Routing
    verdict = models.TextField(blank=True, default='')
    model_used = models.CharField(max_length=100, default='gemini/gemini-3.6-flash')
    grounded_sources = models.JSONField(default=list, blank=True)
    is_fake = models.BooleanField(default=False)
    confidence_score = models.FloatField(default=0.0)  # 0-1
    explanation = models.TextField(blank=True, default='')  # Detailed explanation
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
    
    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username}: {self.claim[:50]} [{self.model_used}]"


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