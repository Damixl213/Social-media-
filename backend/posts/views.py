from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.db.models import Q
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from .models import (Post, Hashtag)
from .serializers import PostSerializer, HashtagSerializer
from users.serializers import UserSearchSerializer
import re
from rest_framework.decorators import (api_view, permission_classes)
from rest_framework.pagination import (PageNumberPagination)
from rest_framework.permissions import IsAuthenticated



# =========================
# GET ALL POSTS
# =========================
@api_view(['GET'])
def get_posts(request):

    posts = Post.objects.all().order_by('-created_at')

    serializer = PostSerializer(posts, many=True)

    return Response(serializer.data)


# =========================
# CREATE POST
# =========================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_post(request):

    serializer = PostSerializer(
        data=request.data
    )

    if serializer.is_valid():

        post = serializer.save(
            user=request.user
        )

        # Extract hashtags
        caption = post.caption

        hashtags = re.findall(
            r"#(\w+)",
            caption
        )

        for tag in hashtags:

            hashtag, created = Hashtag.objects.get_or_create(
                name=tag.lower()
            )

            post.hashtags.add(hashtag)

        return Response(
            PostSerializer(post).data
        )

    return Response(serializer.errors)

# =========================
# New POST
# =========================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def feed_posts(request):

    user = request.user
    
    # Import personalized feed utility
    from .utils import get_personalized_feed

    # Get personalized feed (max 100 posts)
    posts = get_personalized_feed(user, limit=100, days=30)

    paginator = PageNumberPagination()

    paginator.page_size = 10

    result_page = paginator.paginate_queryset(
        posts,
        request
    )

    serializer = PostSerializer(
        result_page,
        many=True
    )

    return paginator.get_paginated_response(
        serializer.data
    )
# =========================
# LIKE / UNLIKE POST
# =========================
@api_view(['POST'])
def like_post(request, post_id):

    user_id = request.data.get('user')

    post = get_object_or_404(Post, id=post_id)

    user = User.objects.get(id=user_id)

    # Unlike
    if user in post.likes.all():

        post.likes.remove(user)

        return Response({
            "message": "Post unliked"
        })

    # Like
    else:

        post.likes.add(user)
        
        # Create like notification (only if liking own post)
        if post.user != user:
            from users.models import Notification
            Notification.objects.create(
                user=post.user,
                notification_type='like',
                actor=user,
                post=post
            )

        return Response({
            "message": "Post liked"
        })


# =========================
# REPOST POST
# =========================
@api_view(['POST'])
def repost_post(request, post_id):

    user_id = request.data.get('user')
    
    caption = request.data.get('caption', '')

    original_post = get_object_or_404(Post, id=post_id)

    user = User.objects.get(id=user_id)

    repost = Post.objects.create(
        user=user,
        repost_of=original_post,
        caption= caption
    )
    
    # Create repost notification (only if reposting someone else's post)
    if original_post.user != user:
        from users.models import Notification
        Notification.objects.create(
            user=original_post.user,
            notification_type='repost',
            actor=user,
            post=original_post
        )

    serializer = PostSerializer(repost)

    return Response(
        serializer.data,
        status=status.HTTP_201_CREATED
    )


# =========================
# DELETE POST
# =========================
@api_view(['DELETE'])
def delete_post(request, post_id):

    post = get_object_or_404(Post, id=post_id)

    post.delete()

    return Response({
        "message": "Post deleted successfully"
    })  


# =========================
# SEARCH SYSTEM
# =========================

@api_view(['GET'])
def search_posts(request):
    """Search posts by caption, hashtags"""
    query = request.query_params.get('q', '').strip()
    
    if not query or len(query) < 2:
        return Response({
            "error": "Search query must be at least 2 characters"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Search in caption and hashtags
    posts = Post.objects.filter(
        Q(caption__icontains=query) |
        Q(hashtags__name__icontains=query)
    ).distinct().order_by('-created_at')
    
    paginator = PageNumberPagination()
    paginator.page_size = 20
    
    result_page = paginator.paginate_queryset(posts, request)
    serializer = PostSerializer(result_page, many=True)
    
    return paginator.get_paginated_response(serializer.data)


@api_view(['GET'])
def search_hashtags(request):
    """Search hashtags by name"""
    query = request.query_params.get('q', '').strip()
    
    if not query or len(query) < 1:
        return Response({
            "error": "Search query must be at least 1 character"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    hashtags = Hashtag.objects.filter(
        name__icontains=query
    ).order_by('name')[:20]
    
    serializer = HashtagSerializer(hashtags, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def search_users(request):
    """Search users by username or email"""
    query = request.query_params.get('q', '').strip()
    
    if not query or len(query) < 2:
        return Response({
            "error": "Search query must be at least 2 characters"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    users = User.objects.filter(
        Q(username__icontains=query) |
        Q(email__icontains=query)
    ).exclude(username='AnonymousUser')[:20]
    
    serializer = UserSearchSerializer(users, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def search_all(request):
    """Combined search across posts, users, and hashtags"""
    query = request.query_params.get('q', '').strip()
    
    if not query or len(query) < 2:
        return Response({
            "error": "Search query must be at least 2 characters"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    # Search posts
    posts = Post.objects.filter(
        Q(caption__icontains=query) |
        Q(hashtags__name__icontains=query)
    ).distinct()[:10]
    
    # Search users
    users = User.objects.filter(
        Q(username__icontains=query) |
        Q(email__icontains=query)
    ).exclude(username='AnonymousUser')[:10]
    
    # Search hashtags
    hashtags = Hashtag.objects.filter(
        name__icontains=query
    )[:10]
    
    return Response({
        'posts': PostSerializer(posts, many=True).data,
        'users': UserSearchSerializer(users, many=True).data,
        'hashtags': HashtagSerializer(hashtags, many=True).data,
    })


# =========================
# REELS FEED
# =========================

@api_view(['GET'])
def reels_feed(request):
    """Get trending reels for short-form video discovery"""
    from .utils import get_trending_reels
    
    reels = get_trending_reels(limit=100)
    
    paginator = PageNumberPagination()
    paginator.page_size = 20
    
    result_page = paginator.paginate_queryset(reels, request)
    serializer = PostSerializer(result_page, many=True)
    
    return paginator.get_paginated_response(serializer.data)