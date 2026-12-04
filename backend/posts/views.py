from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.db.models import Q

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, AllowAny

from ai_moderation.media_moderation import (
    MediaModerationUnavailable,
    moderate_uploaded_media,
)
from .models import Post, Hashtag
from .serializers import PostSerializer, HashtagSerializer
from .utils import calculate_feed_score, get_personalized_feed
from .interest_tags import (
    extract_hashtags,
    get_interest_names_for_hashtags,
)
from .media_previews import create_restricted_preview
from users.serializers import UserSearchSerializer
from users.models import Interest


# =========================
# GET ALL POSTS
# =========================
@api_view(['GET'])
def get_posts(request):
    post_type = request.query_params.get('post_type')
    user_id = request.query_params.get('user') or request.query_params.get('user_id')
    
    posts = Post.objects.all().select_related('user', 'user__profile').prefetch_related('hashtags', 'likes')
    
    # Filter private posts
    if request.user.is_authenticated:
        posts = posts.exclude(
            Q(user__profile__is_private=True) & 
            ~Q(user=request.user) & 
            ~Q(user__profile__followers=request.user)
        )
    else:
        posts = posts.exclude(user__profile__is_private=True)

    if post_type:
        posts = posts.filter(post_type=post_type)
    if user_id:
        posts = posts.filter(user_id=user_id)

    posts = posts.order_by('-created_at').distinct()

    paginator = PageNumberPagination()
    paginator.page_size = 20
    result_page = paginator.paginate_queryset(posts, request)
    serializer = PostSerializer(result_page, many=True, context={'request': request})
    return paginator.get_paginated_response(serializer.data)


# =========================
# CREATE POST
# =========================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_post(request):
    serializer = PostSerializer(
        data=request.data,
        context={'request': request}
    )

    if serializer.is_valid():
        media_checks = []
        min_age = 0
        warnings = []

        # The configured Roboflow model is image-only. Videos are not sent
        # through image inference or assigned image-moderation restrictions.
        for field_name, media_type in (("image", "image"),):
            uploaded = request.FILES.get(field_name)
            if not uploaded:
                continue

            try:
                _, policy = moderate_uploaded_media(uploaded, media_type)
            except ValueError as media_error:
                return Response(
                    {"error": str(media_error)},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            except MediaModerationUnavailable as media_error:
                return Response(
                    {"error": str(media_error)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

            if not policy["allowed"]:
                return Response(
                    {"error": policy["block_reason"]},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            min_age = max(min_age, policy["min_age"])
            if policy["warning"]:
                warnings.append((policy["min_age"], policy["warning"]))
            media_checks.append(policy["moderation_data"])

        post_fields = {
            "user": request.user,
            "min_age": min_age,
            "warning": max(warnings, key=lambda item: item[0])[1] if warnings else "",
            "moderation": {"media_checks": media_checks} if media_checks else {},
        }
        if min_age > 0:
            for media_field, media_type, preview_field in (
                ("image", "image", "restricted_image_preview"),
                ("video", "video", "restricted_video_preview"),
            ):
                uploaded = request.FILES.get(media_field)
                if uploaded:
                    try:
                        post_fields[preview_field] = create_restricted_preview(
                            uploaded,
                            media_type,
                        )
                    except ValueError as preview_error:
                        return Response(
                            {"error": str(preview_error)},
                            status=status.HTTP_400_BAD_REQUEST,
                        )

        post = serializer.save(**post_fields)

        caption = post.caption or ''
        hashtags = extract_hashtags(caption)
        mapped_interest_names = get_interest_names_for_hashtags(hashtags)

        for tag_name in hashtags:
            hashtag, _ = Hashtag.objects.get_or_create(
                name=tag_name.lower()
            )
            post.hashtags.add(hashtag)
        if hashtags:
            interest_filter = Q(name__in=mapped_interest_names)
            for tag_name in hashtags:
                # Preserve support for existing custom interests without aliases.
                interest_filter |= Q(name__iexact=tag_name)
            post.interests.add(*Interest.objects.filter(interest_filter).distinct())

        return Response(
            PostSerializer(post, context={'request': request}).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


# =========================
# FEED POSTS
# =========================
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def feed_posts(request):
    # Retrieve user IDs of followed accounts from Profile.followers relationship
    following_user_ids = list(request.user.following.values_list('user_id', flat=True))
    
    # Retrieve posts from followed users + user's own posts
    posts = Post.objects.filter(
        Q(user_id__in=following_user_ids) | Q(user=request.user)
    ).select_related('user', 'user__profile').prefetch_related('hashtags', 'likes').order_by('-created_at').distinct()

    paginator = PageNumberPagination()
    paginator.page_size = 20
    result_page = paginator.paginate_queryset(posts, request)
    serializer = PostSerializer(result_page, many=True, context={'request': request})
    return paginator.get_paginated_response(serializer.data)


# =========================
# PERSONALIZED FOR-YOU FEED
# =========================
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def for_you_feed(request):
    candidates = get_personalized_feed(request.user)
    ranked_posts = sorted(
        candidates,
        key=lambda post: (
            calculate_feed_score(post, request.user),
            post.created_at,
            post.id,
        ),
        reverse=True,
    )

    paginator = PageNumberPagination()
    paginator.page_size = 20
    result_page = paginator.paginate_queryset(ranked_posts, request)
    serializer = PostSerializer(result_page, many=True, context={'request': request})
    return paginator.get_paginated_response(serializer.data)


# =========================
# LIKE POST
# =========================
@api_view(['POST'])
def like_post(request, post_id):
    post = get_object_or_404(Post, id=post_id)

    if request.user.is_authenticated:
        user = request.user
    else:
        user_id = request.data.get('user')
        if not user_id:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)
        user = get_object_or_404(User, id=user_id)

    if user in post.likes.all():
        post.likes.remove(user)
        return Response({
            "message": "Post unliked",
            "is_liked": False,
            "total_likes": post.total_likes()
        })
    else:
        post.likes.add(user)
        if post.user != user:
            from users.models import Notification
            Notification.objects.create(
                user=post.user,
                notification_type='like',
                actor=user,
                post=post
            )
        return Response({
            "message": "Post liked",
            "is_liked": True,
            "total_likes": post.total_likes()
        })


# =========================
# REPOST POST
# =========================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def repost_post(request, post_id):
    original_post = get_object_or_404(Post, id=post_id)
    action = request.data.get('action')

    existing_repost = Post.objects.filter(
        user=request.user,
        repost_of=original_post
    ).first()

    if action == 'undo':
        if existing_repost:
            existing_repost.delete()
            return Response({
                "message": "Repost removed",
                "is_reposted": False,
                "total_reposts": original_post.total_reposts()
            }, status=status.HTTP_200_OK)
        return Response({"message": "Not reposted"}, status=status.HTTP_400_BAD_REQUEST)

    if existing_repost:
        return Response({
            "error": "You have already reposted this post. Click again to undo.",
            "already_reposted": True,
            "is_reposted": True,
            "total_reposts": original_post.total_reposts()
        }, status=status.HTTP_400_BAD_REQUEST)

    caption = request.data.get('caption', f"Reposted: {original_post.caption[:50]}")
    repost = Post.objects.create(
        user=request.user,
        caption=caption,
        image=original_post.image,
        video=original_post.video,
        restricted_image_preview=original_post.restricted_image_preview,
        restricted_video_preview=original_post.restricted_video_preview,
        post_type=original_post.post_type,
        min_age=original_post.min_age,
        warning=original_post.warning,
        moderation=original_post.moderation,
        repost_of=original_post
    )

    for tag in original_post.hashtags.all():
        repost.hashtags.add(tag)

    if original_post.user != request.user:
        from users.models import Notification
        Notification.objects.create(
            user=original_post.user,
            notification_type='repost',
            actor=request.user,
            post=original_post
        )

    return Response({
        "message": "Post reposted successfully",
        "is_reposted": True,
        "total_reposts": original_post.total_reposts(),
        "post": PostSerializer(repost, context={'request': request}).data
    }, status=status.HTTP_201_CREATED)


# =========================
# DELETE POST
# =========================
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_post(request, post_id):
    post = get_object_or_404(Post, id=post_id)

    if post.user != request.user and not request.user.is_staff:
        return Response(
            {"error": "You do not have permission to delete this post"},
            status=status.HTTP_403_FORBIDDEN
        )

    post.delete()
    return Response(
        {"message": "Post deleted successfully"},
        status=status.HTTP_200_OK
    )


# =========================
# SEARCH
# =========================
@api_view(['GET'])
def search_posts(request):
    query = request.query_params.get('q', '')
    if not query:
        return Response([])

    posts = Post.objects.filter(
        Q(caption__icontains=query) |
        Q(hashtags__name__icontains=query)
    ).distinct()

    serializer = PostSerializer(posts, many=True, context={'request': request})
    return Response(serializer.data)


@api_view(['GET'])
def search_hashtags(request):
    query = request.query_params.get('q', '')
    if not query:
        return Response([])

    hashtags = Hashtag.objects.filter(name__icontains=query)
    serializer = HashtagSerializer(hashtags, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def search_users(request):
    query = request.query_params.get('q', '')
    if not query:
        return Response([])

    users = User.objects.filter(
        Q(username__icontains=query) |
        Q(email__icontains=query)
    ).exclude(username='AnonymousUser')

    serializer = UserSearchSerializer(users, many=True, context={'request': request})
    return Response(serializer.data)


@api_view(['GET'])
def search_all(request):
    query = request.query_params.get('q', '').strip()
    if not query:
        return Response({
            'posts': [],
            'users': [],
            'hashtags': [],
        })

    posts = Post.objects.filter(
        Q(caption__icontains=query) |
        Q(hashtags__name__icontains=query)
    ).distinct()[:10]

    users = User.objects.filter(
        Q(username__icontains=query) |
        Q(email__icontains=query)
    ).exclude(username='AnonymousUser')[:10]

    hashtags = Hashtag.objects.filter(name__icontains=query)[:10]

    return Response({
        'posts': PostSerializer(posts, many=True, context={'request': request}).data,
        'users': UserSearchSerializer(users, many=True, context={'request': request}).data,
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
    serializer = PostSerializer(result_page, many=True, context={'request': request})
    
    return paginator.get_paginated_response(serializer.data)