from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.utils import timezone
from datetime import timedelta

from .models import Comment
from .serializers import CommentSerializer
from ai_moderation.utils import check_comment_toxicity


@api_view(['GET'])
def get_comments(request):
    post_id = request.query_params.get('post') or request.query_params.get('post_id')
    comments = Comment.objects.all().order_by('created_at')
    
    if post_id:
        comments = comments.filter(post_id=post_id)

    serializer = CommentSerializer(comments, many=True, context={'request': request})
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_comment(request):
    user = request.user
    profile = getattr(user, 'profile', None)

    # 1. Check if user is currently restricted from commenting
    if profile:
        is_restricted, remaining_secs = profile.is_comment_restricted()
        if is_restricted:
            hours = max(1, remaining_secs // 3600)
            return Response({
                "error": "🙄 That is your 5th spicy comment in a row. Even our automated bots are feeling personally attacked at this point. We’ve locked your typing fingers for 24 hours to give our servers a break from the attitude.",
                "message": "🙄 That is your 5th spicy comment in a row. Even our automated bots are feeling personally attacked at this point. We’ve locked your typing fingers for 24 hours to give our servers a break from the attitude.",
                "restricted": True,
                "remaining_seconds": remaining_secs,
                "remaining_hours": hours,
            }, status=status.HTTP_403_FORBIDDEN)

    data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
    if 'content' in data and 'comment' not in data:
        data['comment'] = data['content']

    comment_text = data.get('comment', '').strip()

    # 2. Run AI toxicity & offensive words moderation check
    toxicity_score, is_offensive, matched_words = check_comment_toxicity(comment_text)

    if is_offensive or toxicity_score >= 0.5:
        strike = 1
        if profile:
            profile.offensive_comments_count = (profile.offensive_comments_count or 0) + 1
            strike = profile.offensive_comments_count
            
            if strike >= 5:
                profile.comment_restricted_until = timezone.now() + timedelta(hours=24)
                profile.save(update_fields=['offensive_comments_count', 'comment_restricted_until'])
                
                return Response({
                    "error": "🙄 That is your 5th spicy comment in a row. Even our automated bots are feeling personally attacked at this point. We’ve locked your typing fingers for 24 hours to give our servers a break from the attitude.",
                    "message": "🙄 That is your 5th spicy comment in a row. Even our automated bots are feeling personally attacked at this point. We’ve locked your typing fingers for 24 hours to give our servers a break from the attitude.",
                    "offensive": True,
                    "restricted": True,
                    "strike_count": strike,
                    "toxicity_score": toxicity_score,
                }, status=status.HTTP_400_BAD_REQUEST)
            else:
                profile.save(update_fields=['offensive_comments_count'])
        
        return Response({
            "error": "Add a comment ? This comment may be offensive or violate our Community Guidelines :)",
            "message": "Add a comment ? This comment may be offensive or violate our Community Guidelines :)",
            "offensive": True,
            "restricted": False,
            "strike_count": strike,
            "toxicity_score": toxicity_score,
        }, status=status.HTTP_400_BAD_REQUEST)

    # 3. Clean comment: validate and save
    serializer = CommentSerializer(data=data, context={'request': request})

    if serializer.is_valid():
        comment = serializer.save(user=request.user, toxicity_score=toxicity_score)
        
        # Create comment notification
        if comment.post.user != comment.user:
            from users.models import Notification
            Notification.objects.create(
                user=comment.post.user,
                notification_type='comment',
                actor=comment.user,
                post=comment.post,
                comment=comment
            )

        return Response(
            CommentSerializer(comment, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def edit_comment(request, comment_id):
    """Edit an existing comment if within 48 hours and requested by comment author"""
    comment = get_object_or_404(Comment, id=comment_id)
    
    # 1. Author check
    if comment.user != request.user:
        return Response(
            {"error": "You can only edit your own comments."},
            status=status.HTTP_403_FORBIDDEN
        )
    
    # 2. 48-Hour window check
    if timezone.now() - comment.created_at > timedelta(hours=48):
        return Response(
            {"error": "Comments can only be edited within 48 hours of posting."},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    comment_text = request.data.get('comment') or request.data.get('content') or ''
    comment_text = str(comment_text).strip()
    
    if not comment_text:
        return Response({"error": "Comment text cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
        
    # 3. AI toxicity check
    toxicity_score, is_offensive, matched_words = check_comment_toxicity(comment_text)
    if is_offensive or toxicity_score >= 0.5:
        return Response({
            "error": "This edited comment may be offensive or violate Community Guidelines.",
            "offensive": True,
            "toxicity_score": toxicity_score,
        }, status=status.HTTP_400_BAD_REQUEST)
        
    comment.comment = comment_text
    comment.toxicity_score = toxicity_score
    comment.save(update_fields=['comment', 'toxicity_score'])
    
    return Response(
        CommentSerializer(comment, context={'request': request}).data,
        status=status.HTTP_200_OK
    )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_comment(request, comment_id):
    """Delete a comment (allowed for comment author, post owner, or staff)"""
    comment = get_object_or_404(Comment, id=comment_id)
    
    is_author = request.user == comment.user
    is_post_owner = request.user == comment.post.user
    
    if not is_author and not is_post_owner and not request.user.is_staff:
        return Response(
            {"error": "You are not authorized to delete this comment."},
            status=status.HTTP_403_FORBIDDEN
        )
        
    comment.delete()
    return Response({"message": "Comment deleted successfully."}, status=status.HTTP_200_OK)
