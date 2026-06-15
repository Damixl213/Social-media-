from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from rest_framework.decorators import (
    api_view,
    permission_classes
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from .models import Profile, Notification, NotificationSettings
from .serializers import RegisterSerializer, NotificationSerializer


@api_view(['GET'])
def test_api(request):
    return Response({
        "message": "Backend working successfully"
    })

# Registeration 

@api_view(['POST'])
def register_user(request):

    serializer = RegisterSerializer(
        data=request.data
    )

    if serializer.is_valid():

        serializer.save()

        return Response({
            "message": "User registered successfully"
        })

    return Response(serializer.errors)

#Follow/Unfollow

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def follow_user(request, user_id):

    current_user = request.user

    user_to_follow = get_object_or_404(
        User,
        id=user_id
    )

    profile = user_to_follow.profile

    # Prevent self-follow
    if current_user == user_to_follow:

        return Response({
            "message": "You cannot follow yourself"
        })

    # Unfollow
    if current_user in profile.followers.all():

        profile.followers.remove(current_user)

        return Response({
            "message":
            f"{current_user.username} unfollowed {user_to_follow.username}"
        })

    # Follow
    else:

        profile.followers.add(current_user)
        
        # Create follow notification
        Notification.objects.create(
            user=user_to_follow,
            notification_type='follow',
            actor=current_user
        )

        return Response({
            "message":
            f"{current_user.username} followed {user_to_follow.username}"
        })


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