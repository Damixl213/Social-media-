from rest_framework import serializers
from .models import PostModeration, CommentModeration, UserSubscription, ClaimVerification, PaystackPayment


class PostModerationSerializer(serializers.ModelSerializer):
    post_id = serializers.IntegerField(source='post.id', read_only=True)
    post_caption = serializers.CharField(source='post.caption', read_only=True)
    
    class Meta:
        model = PostModeration
        fields = [
            'id',
            'post_id',
            'post_caption',
            'is_fake_news',
            'fake_news_score',
            'credibility_score',
            'contains_misinformation',
            'contains_hate_speech',
            'contains_spam',
            'status',
            'reason',
            'created_at'
        ]


class CommentModerationSerializer(serializers.ModelSerializer):
    comment_id = serializers.IntegerField(source='comment.id', read_only=True)
    comment_text = serializers.CharField(source='comment.comment', read_only=True)
    
    class Meta:
        model = CommentModeration
        fields = [
            'id',
            'comment_id',
            'comment_text',
            'toxicity_score',
            'is_toxic',
            'contains_hate_speech',
            'contains_spam',
            'contains_profanity',
            'status',
            'reason',
            'created_at'
        ]


class UserSubscriptionSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    is_trial_expired = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = UserSubscription
        fields = [
            'username',
            'tier',
            'trial_start_date',
            'is_trial_expired',
            'prompts_used_this_month',
            'is_premium',
            'premium_until',
            'created_at'
        ]
        read_only_fields = ['created_at', 'prompts_used_this_month', 'is_trial_expired']


class ClaimVerificationSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    remaining_queries = serializers.SerializerMethodField()
    
    class Meta:
        model = ClaimVerification
        fields = [
            'id',
            'username',
            'claim',
            'media_url',
            'media_type',
            'verdict',
            'model_used',
            'grounded_sources',
            'is_fake',
            'confidence_score',
            'explanation',
            'sources',
            'category',
            'remaining_queries',
            'created_at'
        ]
        read_only_fields = [
            'id',
            'verdict',
            'model_used',
            'grounded_sources',
            'is_fake',
            'confidence_score',
            'explanation',
            'sources',
            'category',
            'created_at'
        ]
    
    def get_remaining_queries(self, obj):
        """Calculate remaining queries for free tier users"""
        subscription = UserSubscription.objects.get(user=obj.user)
        if subscription.is_premium:
            return None  # Unlimited
        return max(0, 5 - subscription.prompts_used_this_month)


class PaystackPaymentSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    
    class Meta:
        model = PaystackPayment
        fields = [
            'id',
            'user_id',
            'username',
            'amount',
            'reference',
            'status',
            'authorization_url',
            'access_code',
            'subscription_duration_days',
            'created_at',
            'updated_at'
        ]
        read_only_fields = [
            'id',
            'user_id',
            'username',
            'reference',
            'authorization_url',
            'access_code',
            'created_at',
            'updated_at'
        ]