from django.contrib import admin
from .models import PostModeration, CommentModeration, UserSubscription, ClaimVerification, PaystackPayment


@admin.register(PostModeration)
class PostModerationAdmin(admin.ModelAdmin):
    list_display = ('post', 'is_fake_news', 'credibility_score', 'status', 'created_at')
    list_filter = ('status', 'is_fake_news')
    search_fields = ('post__caption',)


@admin.register(CommentModeration)
class CommentModerationAdmin(admin.ModelAdmin):
    list_display = ('comment', 'is_toxic', 'toxicity_score', 'status', 'created_at')
    list_filter = ('status', 'is_toxic')
    search_fields = ('comment__comment',)


@admin.register(UserSubscription)
class UserSubscriptionAdmin(admin.ModelAdmin):
    list_display = ('user', 'tier', 'is_premium', 'prompts_used_this_month', 'premium_until', 'created_at')
    list_filter = ('tier', 'is_premium')
    search_fields = ('user__username',)
    readonly_fields = ('created_at', 'updated_at', 'last_reset')


@admin.register(ClaimVerification)
class ClaimVerificationAdmin(admin.ModelAdmin):
    list_display = ('user', 'claim', 'is_fake', 'category', 'confidence_score', 'created_at')
    list_filter = ('category', 'is_fake', 'created_at')
    search_fields = ('user__username', 'claim')
    readonly_fields = ('created_at',)


@admin.register(PaystackPayment)
class PaystackPaymentAdmin(admin.ModelAdmin):
    list_display = ('user', 'amount', 'status', 'reference', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'reference')
    readonly_fields = ('created_at', 'updated_at', 'reference')
    fieldlist_display = [
        ('user', 'amount'),
        ('reference', 'status'),
        ('authorization_url', 'access_code'),
        ('created_at', 'updated_at'),
    ]