from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q
from posts.models import Post
from comments.models import Comment
from .models import PostModeration, CommentModeration, UserSubscription, ClaimVerification
from .serializers import (
    PostModerationSerializer, 
    CommentModerationSerializer,
    UserSubscriptionSerializer,
    ClaimVerificationSerializer
)
from .utils import (
    analyze_toxicity, 
    detect_fake_news_keywords, 
    calculate_credibility_score,
    verify_claim_with_bert
)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def moderate_post(request, post_id):
    """Analyze and moderate a post"""
    
    post = get_object_or_404(Post, id=post_id)
    
    # Get or create moderation record
    moderation, created = PostModeration.objects.get_or_create(post=post)
    
    # Analyze post text
    text = post.caption
    
    # Check for fake news
    fake_score, is_fake, is_spam = detect_fake_news_keywords(text)
    
    # Calculate credibility
    credibility = calculate_credibility_score(text)
    
    # Update moderation
    moderation.fake_news_score = fake_score
    moderation.is_fake_news = is_fake
    moderation.contains_spam = is_spam
    moderation.credibility_score = credibility
    
    # Set status based on scores
    if is_fake or is_spam:
        moderation.status = 'flagged'
        moderation.reason = 'Potential misinformation or spam detected'
    else:
        moderation.status = 'approved'
    
    moderation.save()
    
    # Also update the Post model's credibility_score and is_fake_news
    post.credibility_score = credibility
    post.is_fake_news = is_fake
    post.save()
    
    serializer = PostModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def moderate_comment(request, comment_id):
    """Analyze and moderate a comment"""
    
    comment = get_object_or_404(Comment, id=comment_id)
    
    # Get or create moderation record
    moderation, created = CommentModeration.objects.get_or_create(comment=comment)
    
    # Analyze toxicity using Google Perspective API
    toxicity = analyze_toxicity(comment.comment)
    
    # Set flags based on toxicity
    moderation.toxicity_score = toxicity
    moderation.is_toxic = toxicity > 0.7  # Flag if >70% toxic
    
    # Set status
    if toxicity > 0.7:
        moderation.status = 'flagged'
        moderation.reason = f'High toxicity detected: {toxicity:.2%}'
    else:
        moderation.status = 'approved'
    
    moderation.save()
    
    # Also update the Comment model's toxicity_score
    comment.toxicity_score = toxicity
    comment.save()
    
    serializer = CommentModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def get_post_moderation(request, post_id):
    """Get moderation result for a post"""
    
    moderation = get_object_or_404(PostModeration, post_id=post_id)
    serializer = PostModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def get_comment_moderation(request, comment_id):
    """Get moderation result for a comment"""
    
    moderation = get_object_or_404(CommentModeration, comment_id=comment_id)
    serializer = CommentModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def flagged_posts(request):
    """Get all flagged posts"""
    
    flagged = PostModeration.objects.filter(status='flagged')
    serializer = PostModerationSerializer(flagged, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def flagged_comments(request):
    """Get all flagged comments"""
    
    flagged = CommentModeration.objects.filter(status='flagged')
    serializer = CommentModerationSerializer(flagged, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_claim(request):
    """
    Fact-check a claim using AI (Grok-like bot).
    
    Free tier: 5 queries per month
    Premium: Unlimited queries
    
    Request body: {"claim": "moon landing was fake"}
    """
    
    user = request.user
    claim = request.data.get('claim', '').strip()
    
    if not claim:
        return Response(
            {'error': 'Claim text is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    if len(claim) < 5:
        return Response(
            {'error': 'Claim must be at least 5 characters'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Get or create subscription
    subscription, created = UserSubscription.objects.get_or_create(user=user)
    
    # Reset monthly count if needed (every 30 days)
    if subscription.prompts_used_this_month >= 5:
        days_passed = (timezone.now() - subscription.last_reset).days
        if days_passed >= 30:
            subscription.prompts_used_this_month = 0
            subscription.last_reset = timezone.now()
            subscription.save()
    
    # Check if user can use bot
    if not subscription.can_use_bot():
        remaining = 0 if not subscription.is_premium else None
        return Response(
            {
                'error': 'Query limit reached. Upgrade to premium for unlimited access.',
                'tier': subscription.tier,
                'prompts_used': subscription.prompts_used_this_month,
                'remaining_queries': remaining
            },
            status=status.HTTP_429_TOO_MANY_REQUESTS
        )
    
    # Verify claim with AI
    result = verify_claim_with_bert(claim)
    
    # Create verification record
    verification = ClaimVerification.objects.create(
        user=user,
        claim=claim,
        is_fake=result['is_fake'],
        confidence_score=result['confidence'],
        explanation=result['explanation'],
        sources=result.get('sources', ''),
        category=result['category']
    )
    
    # Decrement prompts for free tier
    if not subscription.is_premium:
        subscription.prompts_used_this_month += 1
        subscription.save()
    
    # Prepare response
    serializer = ClaimVerificationSerializer(verification)
    response_data = serializer.data
    response_data['tier'] = subscription.tier
    response_data['remaining_queries'] = (
        None if subscription.is_premium 
        else max(0, 5 - subscription.prompts_used_this_month)
    )
    
    return Response(response_data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def user_subscription(request):
    """Get current subscription status"""
    
    subscription, created = UserSubscription.objects.get_or_create(user=request.user)
    serializer = UserSubscriptionSerializer(subscription)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upgrade_subscription(request):
    """Upgrade to premium subscription (placeholder for payment)"""
    
    subscription, _ = UserSubscription.objects.get_or_create(user=request.user)
    
    # Placeholder: In production, integrate with Stripe/PayPal
    # For now, just upgrade directly
    from datetime import timedelta
    subscription.is_premium = True
    subscription.tier = 'premium'
    subscription.premium_until = timezone.now() + timedelta(days=30)
    subscription.prompts_used_this_month = 0  # Reset on upgrade
    subscription.save()
    
    serializer = UserSubscriptionSerializer(subscription)
    return Response({
        'message': 'Successfully upgraded to premium',
        'subscription': serializer.data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initialize_paystack_payment(request):
    """
    Initialize Paystack payment for premium subscription
    
    Request body:
    {
        "amount": 2500  (optional, defaults to PREMIUM_PRICE_NGN)
    }
    """
    
    from .models import PaystackPayment
    from .paystack_utils import initialize_payment
    
    user = request.user
    amount = request.data.get('amount')
    
    print(f"DEBUG: Initializing payment for {user.username}")
    
    # Initialize payment with Paystack
    result = initialize_payment(user, amount)
    
    if result['status'] != 'success':
        return Response(
            {'error': result['message']},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Save payment record
    payment_data = result['data']
    reference = payment_data.get('reference', '')
    amount_to_charge = amount or 2500  # Default amount in NGN
    
    payment = PaystackPayment.objects.create(
        user=user,
        amount=amount_to_charge,
        reference=reference,
        status='pending',
        authorization_url=payment_data.get('authorization_url', ''),
        access_code=payment_data.get('access_code', '')
    )
    
    print(f"DEBUG: Payment record created: {payment.id}")
    
    return Response({
        'status': 'success',
        'message': 'Payment initialized. Redirect user to authorization URL.',
        'authorization_url': payment_data.get('authorization_url'),
        'access_code': payment_data.get('access_code'),
        'reference': reference,
        'amount': amount_to_charge,
        'currency': 'NGN'
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_paystack_payment(request):
    """
    Verify Paystack payment and activate premium subscription
    
    Request body:
    {
        "reference": "premium_12345_1234567890"
    }
    """
    
    from .models import PaystackPayment
    from .paystack_utils import verify_payment
    from datetime import timedelta
    
    user = request.user
    reference = request.data.get('reference', '').strip()
    
    if not reference:
        return Response(
            {'error': 'Reference code is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    print(f"DEBUG: Verifying payment for {user.username} with reference: {reference}")
    
    # Verify payment with Paystack
    result = verify_payment(reference)
    
    if result['status'] != 'success':
        return Response(
            {'error': result['message']},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    payment_status = result['payment_status']
    
    # Update payment record
    try:
        payment = PaystackPayment.objects.get(reference=reference, user=user)
        payment.status = payment_status
        payment.save()
    except PaystackPayment.DoesNotExist:
        return Response(
            {'error': 'Payment record not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # If payment successful, upgrade subscription
    if payment_status == 'success':
        subscription, _ = UserSubscription.objects.get_or_create(user=user)
        subscription.is_premium = True
        subscription.tier = 'premium'
        subscription.premium_until = timezone.now() + timedelta(days=30)
        subscription.prompts_used_this_month = 0  # Reset on upgrade
        subscription.save()
        
        print(f"DEBUG: User {user.username} upgraded to premium")
        
        return Response({
            'status': 'success',
            'message': 'Payment verified! Premium subscription activated.',
            'payment_status': payment_status,
            'subscription': {
                'tier': 'premium',
                'is_premium': True,
                'premium_until': subscription.premium_until,
                'prompts_used_this_month': subscription.prompts_used_this_month
            }
        }, status=status.HTTP_200_OK)
    else:
        return Response({
            'status': 'pending',
            'message': f'Payment is {payment_status}. Please try again later.',
            'payment_status': payment_status
        }, status=status.HTTP_202_ACCEPTED)


@api_view(['POST'])
def paystack_webhook(request):
    """
    Handle Paystack webhook events
    Paystack sends POST to this endpoint on payment events
    """
    
    from .models import PaystackPayment
    from .paystack_utils import verify_webhook_signature
    from datetime import timedelta
    
    # Get signature from header
    signature = request.META.get('HTTP_X_PAYSTACK_SIGNATURE', '')
    
    # Get raw body
    body = request.body
    
    print(f"DEBUG: Webhook received with signature: {signature[:20]}...")
    
    # Verify signature
    if not verify_webhook_signature(body, signature):
        print("ERROR: Webhook signature verification failed")
        return Response(
            {'error': 'Invalid signature'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    # Parse event
    try:
        event = request.data
    except:
        return Response({'error': 'Invalid payload'}, status=status.HTTP_400_BAD_REQUEST)
    
    event_type = event.get('event', '')
    data = event.get('data', {})
    reference = data.get('reference', '')
    payment_status = data.get('status', '')
    
    print(f"DEBUG: Webhook event: {event_type}, reference: {reference}, status: {payment_status}")
    
    # Handle different events
    if event_type == 'charge.success':
        try:
            payment = PaystackPayment.objects.get(reference=reference)
            user = payment.user
            
            # Update payment
            payment.status = 'success'
            payment.save()
            
            # Upgrade subscription
            subscription, _ = UserSubscription.objects.get_or_create(user=user)
            subscription.is_premium = True
            subscription.tier = 'premium'
            subscription.premium_until = timezone.now() + timedelta(days=30)
            subscription.prompts_used_this_month = 0
            subscription.save()
            
            print(f"DEBUG: Webhook processed - user {user.username} upgraded to premium")
            
        except PaystackPayment.DoesNotExist:
            print(f"ERROR: Payment not found for reference: {reference}")
    
    elif event_type == 'charge.failed':
        try:
            payment = PaystackPayment.objects.get(reference=reference)
            payment.status = 'failed'
            payment.save()
            print(f"DEBUG: Payment {reference} marked as failed")
        except PaystackPayment.DoesNotExist:
            pass
    
    # Always return 200 to acknowledge receipt
    return Response({'status': 'ok'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verification_history(request):
    """Get user's claim verification history"""
    
    verifications = ClaimVerification.objects.filter(user=request.user).order_by('-created_at')
    serializer = ClaimVerificationSerializer(verifications, many=True)
    return Response(serializer.data)