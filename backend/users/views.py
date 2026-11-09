import random
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.mail import send_mail

from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import (
    api_view,
    permission_classes
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from .models import Profile, Notification, NotificationSettings, PasswordResetOTP, AccountAppeal
from .serializers import RegisterSerializer, NotificationSerializer, AccountAppealSerializer

User = get_user_model()


@api_view(['GET'])
def test_api(request):
    return Response({
        "message": "Backend working successfully"
    })

# Registeration 


@api_view(['POST'])
def register_user(request):
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        from rest_framework_simplejwt.tokens import RefreshToken
        refresh = RefreshToken.for_user(user)
        return Response({
            "message": "User registered successfully",
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
            }
        }, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

#Follow/Unfollow

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def follow_user(request, user_id):
    current_user = request.user
    user_to_follow = get_object_or_404(User, id=user_id)
    profile = user_to_follow.profile

    # Prevent self-follow
    if current_user == user_to_follow:
        return Response({
            "message": "You cannot follow yourself",
            "is_following": False,
            "followers_count": profile.total_followers()
        }, status=status.HTTP_400_BAD_REQUEST)

    # Unfollow
    if current_user in profile.followers.all():
        profile.followers.remove(current_user)
        is_following = False
        message = f"Unfollowed @{user_to_follow.username}"
    else:
        profile.followers.add(current_user)
        is_following = True
        message = f"Now following @{user_to_follow.username}"
        
        # Create follow notification
        Notification.objects.create(
            user=user_to_follow,
            notification_type='follow',
            actor=current_user
        )

    return Response({
        "message": message,
        "is_following": is_following,
        "followers_count": profile.total_followers()
    }, status=status.HTTP_200_OK)


# =========================
# NOTIFICATION ENDPOINTS
# =========================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_notifications(request):
    """Get all notifications for the current user"""
    user = request.user
    notifications = Notification.objects.filter(user=user)
    
    # Pagination support
    page = request.query_params.get('page', 1)
    limit = request.query_params.get('limit', 20)
    
    try:
        start = (int(page) - 1) * int(limit)
        end = start + int(limit)
        paginated = notifications[start:end]
    except:
        paginated = notifications[:20]
    
    serializer = NotificationSerializer(paginated, many=True)
    return Response({
        'count': notifications.count(),
        'results': serializer.data
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_unread_notifications_count(request):
    """Get count of unread notifications"""
    user = request.user
    unread_count = Notification.objects.filter(
        user=user,
        is_read=False
    ).count()
    
    return Response({
        'unread_count': unread_count
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_notification_as_read(request, notification_id):
    """Mark a specific notification as read"""
    user = request.user
    notification = get_object_or_404(
        Notification,
        id=notification_id,
        user=user
    )
    
    notification.is_read = True
    notification.save()
    
    return Response({
        'message': 'Notification marked as read'
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_all_notifications_as_read(request):
    """Mark all notifications as read"""
    user = request.user
    count = Notification.objects.filter(
        user=user,
        is_read=False
    ).update(is_read=True)
    
    return Response({
        'message': f'{count} notifications marked as read'
    })


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_notification(request, notification_id):
    """Delete a specific notification"""
    user = request.user
    notification = get_object_or_404(
        Notification,
        id=notification_id,
        user=user
    )
    
    notification.delete()
    
    return Response({
        'message': 'Notification deleted'
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def delete_all_notifications(request):
    """Delete all notifications"""
    user = request.user
    count, _ = Notification.objects.filter(user=user).delete()
    
    return Response({
        'message': f'{count} notifications deleted'
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def notification_settings(request):
    """Get or update notification settings"""
    user = request.user
    settings = user.notification_settings
    
    if request.method == 'GET':
        data = {
            'email_on_like': settings.email_on_like,
            'email_on_comment': settings.email_on_comment,
            'email_on_follow': settings.email_on_follow,
            'email_on_repost': settings.email_on_repost,
            'in_app_notifications': settings.in_app_notifications,
        }
        return Response(data)
    
    elif request.method == 'POST':
        settings.email_on_like = request.data.get('email_on_like', settings.email_on_like)
        settings.email_on_comment = request.data.get('email_on_comment', settings.email_on_comment)
        settings.email_on_follow = request.data.get('email_on_follow', settings.email_on_follow)
        settings.email_on_repost = request.data.get('email_on_repost', settings.email_on_repost)
        settings.in_app_notifications = request.data.get('in_app_notifications', settings.in_app_notifications)
        settings.save()
        
        return Response({
            'message': 'Notification settings updated'
        })
    
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    user = request.user
    pic_url = None
    bio = ""
    first_name = ""
    last_name = ""
    try:
        profile = user.profile
        bio = profile.bio or ""
        first_name = profile.first_name or ""
        last_name = profile.last_name or ""
        if profile.profile_picture:
            pic_url = request.build_absolute_uri(profile.profile_picture.url)
    except:
        pass

    following_count = User.objects.filter(profile__followers=user).count()
    is_private = getattr(user.profile, 'is_private', False) if hasattr(user, 'profile') else False

    return Response({
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "first_name": first_name,
        "last_name": last_name,
        "bio": bio,
        "profile_picture": pic_url,
        "following_count": following_count,
        "is_private": is_private,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "is_active": user.is_active,
    })


@api_view(["GET"])
def profile_detail(request, username):
    target_user = get_object_or_404(User, username=username)
    pic_url = None
    bio = ""
    first_name = ""
    last_name = ""
    is_private = False
    try:
        profile = target_user.profile
        bio = profile.bio or ""
        first_name = profile.first_name or ""
        last_name = profile.last_name or ""
        is_private = profile.is_private
        if profile.profile_picture:
            pic_url = request.build_absolute_uri(profile.profile_picture.url)
    except:
        pass

    following_count = User.objects.filter(profile__followers=target_user).count()
    followers_count = target_user.profile.total_followers() if hasattr(target_user, 'profile') else 0
    
    is_following = False
    if request.user.is_authenticated and hasattr(target_user, 'profile'):
        is_following = target_user.profile.followers.filter(id=request.user.id).exists()

    is_me = request.user.is_authenticated and request.user.id == target_user.id
    can_view_content = is_me or not is_private or is_following

    from posts.models import Post
    from posts.serializers import PostSerializer
    if can_view_content:
        user_posts = Post.objects.filter(user=target_user).order_by('-created_at')[:20]
        posts_data = PostSerializer(user_posts, many=True, context={'request': request}).data
    else:
        posts_data = []

    return Response({
        "id": target_user.id,
        "username": target_user.username,
        "first_name": first_name,
        "last_name": last_name,
        "bio": bio,
        "profile_picture": pic_url,
        "followers_count": followers_count,
        "following_count": following_count,
        "is_following": is_following,
        "is_private": is_private,
        "can_view_content": can_view_content,
        "is_me": is_me,
        "posts_count": Post.objects.filter(user=target_user).count(),
        "posts": posts_data,
        "date_joined": target_user.date_joined,
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def toggle_privacy(request):
    """Toggle account privacy (public vs private)"""
    profile = request.user.profile
    profile.is_private = not profile.is_private
    profile.save(update_fields=['is_private'])
    return Response({
        "is_private": profile.is_private,
        "message": f"Your account is now {'Private' if profile.is_private else 'Public'}."
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def update_profile(request):
    user = request.user
    profile = user.profile
    
    profile.bio = request.data.get("bio", profile.bio)
    profile.first_name = request.data.get("first_name", profile.first_name)
    profile.last_name = request.data.get("last_name", profile.last_name)
    
    if "profile_picture" in request.FILES:
        profile.profile_picture = request.FILES["profile_picture"]
        
    profile.save()
    
    pic_url = None
    if profile.profile_picture:
        pic_url = request.build_absolute_uri(profile.profile_picture.url)

    return Response({
        "message": "Profile updated successfully",
        "bio": profile.bio,
        "first_name": profile.first_name,
        "last_name": profile.last_name,
        "profile_picture": pic_url
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def admin_user_list(request):
    if not request.user.is_staff and not request.user.is_superuser:
        return Response({"detail": "Admin access required"}, status=403)

    users = User.objects.all().order_by("-date_joined")
    payload = []
    for user in users:
        payload.append({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "is_active": user.is_active,
            "is_staff": user.is_staff,
            "date_joined": user.date_joined,
        })
    return Response(payload)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def admin_toggle_user_status(request, user_id):
    if not request.user.is_staff and not request.user.is_superuser:
        return Response({"detail": "Admin access required"}, status=403)

    user = get_object_or_404(User, id=user_id)

    if user == request.user:
        return Response({"detail": "You cannot disable your own account"}, status=400)

    user.is_active = not user.is_active
    user.save()

    # If deactivated, disable created groups. If reactivated, enable created groups.
    from chat.models import GroupChat
    GroupChat.objects.filter(creator=user).update(is_active=user.is_active)

    return Response({
        "id": user.id,
        "username": user.username,
        "is_active": user.is_active,
        "message": "User activated (groups restored)" if user.is_active else "User deactivated (groups disabled)"
    })


@api_view(["DELETE", "POST"])
@permission_classes([IsAuthenticated])
def admin_delete_user(request, user_id):
    if not request.user.is_staff and not request.user.is_superuser:
        return Response({"detail": "Admin access required"}, status=403)

    user = get_object_or_404(User, id=user_id)

    if user == request.user:
        return Response({"detail": "You cannot delete your own account"}, status=400)

    # Disable groups created by this user
    from chat.models import GroupChat
    GroupChat.objects.filter(creator=user).update(is_active=False)

    username = user.username
    user.delete()

    return Response({
        "message": f"User @{username} and their account data have been permanently deleted."
    })


@api_view(["POST"])
def submit_account_appeal(request):
    """Allow deactivated users to submit an account reactivation appeal"""
    email = request.data.get("email", "").strip().lower()
    username = request.data.get("username", "").strip().lower()
    message = request.data.get("message", "").strip()

    if not email or not message:
        return Response(
            {"error": "Email address and explanation message are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    user = None
    try:
        if email:
            user = User.objects.filter(email__iexact=email).first()
        if not user and username:
            user = User.objects.filter(username__iexact=username).first()
    except:
        pass

    appeal = AccountAppeal.objects.create(
        user=user,
        email=email,
        username=username or (user.username if user else ""),
        message=message,
        status="pending"
    )

    return Response({
        "message": "Your appeal has been submitted successfully. Our admin moderation team will review your case.",
        "appeal_id": appeal.id
    }, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def admin_appeals_list(request):
    """Admin view for listing account appeals"""
    if not request.user.is_staff and not request.user.is_superuser:
        return Response({"detail": "Admin access required"}, status=403)

    status_filter = request.query_params.get("status")
    appeals = AccountAppeal.objects.all().order_by("-created_at")
    if status_filter:
        appeals = appeals.filter(status=status_filter)

    serializer = AccountAppealSerializer(appeals, many=True)
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def admin_appeal_action(request, appeal_id):
    """Approve or reject a user appeal"""
    if not request.user.is_staff and not request.user.is_superuser:
        return Response({"detail": "Admin access required"}, status=403)

    appeal = get_object_or_404(AccountAppeal, id=appeal_id)
    action = request.data.get("action")  # 'approve' or 'reject'
    admin_notes = request.data.get("admin_notes", "")

    if action == "approve":
        appeal.status = "approved"
        appeal.admin_notes = admin_notes
        appeal.reviewed_at = timezone.now()
        appeal.save()

        # Reactivate user and user's groups
        reactivated_user = appeal.user
        if not reactivated_user and appeal.email:
            reactivated_user = User.objects.filter(email__iexact=appeal.email).first()

        if reactivated_user:
            reactivated_user.is_active = True
            reactivated_user.save(update_fields=['is_active'])
            from chat.models import GroupChat
            GroupChat.objects.filter(creator=reactivated_user).update(is_active=True)

        return Response({
            "message": f"Appeal approved! Account @{appeal.username} has been reactivated and their groups restored."
        })

    elif action == "reject":
        appeal.status = "rejected"
        appeal.admin_notes = admin_notes
        appeal.reviewed_at = timezone.now()
        appeal.save()
        return Response({"message": f"Appeal from @{appeal.username} has been rejected."})

    return Response({"error": "Invalid action. Choose 'approve' or 'reject'."}, status=400)


@api_view(["POST"])
def request_password_reset_otp(request):
    username = request.data.get("username") or request.data.get("email")
    if not username:
        return Response({"detail": "Username or email is required"}, status=400)

    try:
        user = User.objects.get(username=username) if "@" not in username else User.objects.get(email=username)
    except User.DoesNotExist:
        return Response({"detail": "User not found"}, status=404)

    if not user.email:
        return Response({"detail": "This account has no email address"}, status=400)

    otp = str(random.randint(100000, 999999))
    expires_at = timezone.now() + timedelta(minutes=10)

    PasswordResetOTP.objects.filter(user=user).update(used=True)
    PasswordResetOTP.objects.create(user=user, otp=otp, expires_at=expires_at)

    if hasattr(request, "META") and "HTTP_HOST" in request.META:
        pass

    try:
        send_mail(
            subject="Password reset OTP",
            message=f"Your OTP is: {otp}. It expires in 10 minutes.",
            from_email=None,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception:
        # fallback for development
        print(f"OTP for {user.email}: {otp}")

    return Response({
        "message": "OTP sent successfully",
        "email": user.email
    })


@api_view(["POST"])
def reset_password_with_otp(request):
    username = request.data.get("username")
    otp = request.data.get("otp")
    new_password = request.data.get("new_password")

    if not all([username, otp, new_password]):
        return Response({"detail": "Username, otp, and new_password are required"}, status=400)

    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        return Response({"detail": "User not found"}, status=404)

    reset_obj = PasswordResetOTP.objects.filter(user=user, otp=otp).order_by("-created_at").first()
    if not reset_obj:
        return Response({"detail": "Invalid OTP"}, status=400)

    if reset_obj.used or timezone.now() > reset_obj.expires_at:
        return Response({"detail": "OTP expired or already used"}, status=400)

    user.set_password(new_password)
    user.save()

    reset_obj.used = True
    reset_obj.save()

    return Response({"message": "Password reset successful"})
