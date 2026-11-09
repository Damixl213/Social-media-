from django.urls import path
from .views import (
    moderate_post,
    moderate_comment,
    get_post_moderation,
    get_comment_moderation,
    flagged_posts,
    flagged_comments,
    verify_claim,
    user_subscription,
    upgrade_subscription,
    verification_history,
    initialize_paystack_payment,
    verify_paystack_payment,
    paystack_webhook,
    analyze_image,
)

urlpatterns = [
    # Moderate endpoints
    path('moderate/post/<int:post_id>/', moderate_post),
    path('moderate/comment/<int:comment_id>/', moderate_comment),
    
    # Get moderation results
    path('post/<int:post_id>/', get_post_moderation),
    path('comment/<int:comment_id>/', get_comment_moderation),
    
    # Get flagged content
    path('flagged-posts/', flagged_posts),
    path('flagged-comments/', flagged_comments),
    
    # AI Fact-Check Bot & Gateway
    path('verify-claim/', verify_claim, name='verify_claim'),
    path('fact-check/', verify_claim, name='fact_check'),
    path('subscription/', user_subscription, name='user_subscription'),
    path('subscription/upgrade/', upgrade_subscription, name='upgrade_subscription'),
    path('verifications/', verification_history, name='verification_history'),
    
    # Paystack Payment Integration
    path('payment/initialize/', initialize_paystack_payment, name='initialize_payment'),
    path('payment/verify/', verify_paystack_payment, name='verify_payment'),
    path('payment/webhook/', paystack_webhook, name='paystack_webhook'),
    
    # Roboflow Image Analysis
    path('analyze/', analyze_image, name='analyze_image'),
]