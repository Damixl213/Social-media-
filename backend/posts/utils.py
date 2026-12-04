"""
Utility functions for post ranking and feed algorithms
"""
from django.db.models import Q, Count, Exists, OuterRef, Prefetch
from django.utils import timezone
from django.core.exceptions import ObjectDoesNotExist
from datetime import timedelta
from .models import Post
from users.models import Interest


def calculate_engagement_score(post):
    """
    Calculate engagement score for a post.
    Factors: likes, comments, reposts
    Returns a float score.
    """
    likes_count = post._feed_likes_count if hasattr(post, '_feed_likes_count') else post.likes.count()
    comments_count = post._feed_comments_count if hasattr(post, '_feed_comments_count') else post.comment_set.count()
    reposts_count = post._feed_reposts_count if hasattr(post, '_feed_reposts_count') else post.reposts.count()
    likes_score = likes_count * 1.0
    comments_score = comments_count * 2.0
    reposts_score = reposts_count * 3.0

    return likes_score + comments_score + reposts_score


def calculate_feed_score(post, user, weights=None):
    """
    Calculate a composite score for a post in user's feed.
    
    Weights (default):
    - follow_weight: 50% (user follows the post author)
    - interest_weight: 30% (post matches user interests)
    - hashtag_weight: 15% (post has trending hashtags)
    - engagement_weight: 5% (engagement boost)
    
    Args:
        post: Post instance
        user: User instance
        weights: dict with custom weights
    
    Returns:
        float: composite score
    """
    if weights is None:
        weights = {
            'follow_weight': 50,
            'interest_weight': 30,
            'hashtag_weight': 15,
            'engagement_weight': 5,
        }
    
    score = 0
    
    # 1. Follow score (50%)
    following_user_ids = getattr(user, '_feed_following_user_ids', None)
    if following_user_ids is not None:
        is_following = post.user_id in following_user_ids
    else:
        try:
            is_following = post.user.profile.followers.filter(id=user.id).exists()
        except ObjectDoesNotExist:
            is_following = False
    if is_following:
        score += weights['follow_weight']
    
    # 2. Interest score (30%)
    user_interest_ids = getattr(user, '_feed_interest_ids', None)
    if user_interest_ids is None:
        try:
            user_interest_ids = set(user.profile.interests.values_list('id', flat=True))
        except ObjectDoesNotExist:
            user_interest_ids = set()
    post_interests = getattr(post, '_feed_interests', None)
    if post_interests is None:
        post_interest_ids = set(post.interests.values_list('id', flat=True))
    else:
        post_interest_ids = {interest.id for interest in post_interests}
    matching_interests = len(user_interest_ids.intersection(post_interest_ids))
    
    if matching_interests > 0:
        interest_score = (matching_interests / max(len(user_interest_ids), 1)) * weights['interest_weight']
        score += interest_score
    
    # 3. Hashtag score (15%)
    if list(post.hashtags.all()):
        score += weights['hashtag_weight'] * 0.5  # Boost for having hashtags
    
    # 4. Engagement score (5%)
    engagement = calculate_engagement_score(post)
    if engagement > 0:
        # Normalize engagement (0-10 scale)
        normalized_engagement = min(engagement / 10.0, 1.0)
        score += normalized_engagement * weights['engagement_weight']
    
    # 5. Recency boost: Recent posts get slight boost
    age_hours = (timezone.now() - post.created_at).total_seconds() / 3600
    if age_hours < 24:
        score *= 1.1  # 10% boost for posts < 24 hours old
    elif age_hours < 7 * 24:
        score *= 1.05  # 5% boost for posts < 7 days old
    
    return score


def get_personalized_feed(user, limit=500, days=30):
    """Return bounded, privacy-filtered candidates for personalized ranking.

    Candidate posts are limited to the last ``days`` days. If fewer than ten
    match follows, own posts, or interests, recent visible posts backfill the
    same bounded set.
    """
    
    time_window = timezone.now() - timedelta(days=days)
    
    try:
        user_interest_ids = set(user.profile.interests.values_list('id', flat=True))
    except ObjectDoesNotExist:
        user_interest_ids = set()
    following_user_ids = set(user.following.values_list('user_id', flat=True))
    user._feed_interest_ids = user_interest_ids
    user._feed_following_user_ids = following_user_ids

    # Keep the same visibility rule as get_posts for both targeted candidates
    # and discovery backfill: private accounts are visible to owners/followers.
    base_posts = Post.objects.filter(
        created_at__gte=time_window,
    )
    base_posts = base_posts.exclude(
        Q(user__profile__is_private=True)
        & ~Q(user=user)
        & ~Q(user__profile__followers=user)
    ).annotate(
        _feed_likes_count=Count('likes', distinct=True),
        _feed_comments_count=Count('comment', distinct=True),
        _feed_reposts_count=Count('reposts', distinct=True),
        _feed_is_liked=Exists(
            Post.likes.through.objects.filter(
                post_id=OuterRef('pk'),
                user_id=user.id,
            )
        ),
        _feed_is_reposted=Exists(
            Post.objects.filter(user=user, repost_of_id=OuterRef('pk'))
        ),
    ).select_related(
        'user', 'user__profile',
    ).prefetch_related(
        'hashtags',
        Prefetch('interests', queryset=Interest.objects.only('id'), to_attr='_feed_interests'),
    ).order_by('-created_at', '-id').distinct()

    candidate_filter = Q(user=user) | Q(user_id__in=following_user_ids)
    if user_interest_ids:
        candidate_filter |= Q(interests__id__in=user_interest_ids)
    personalized_posts = list(
        base_posts.filter(candidate_filter).distinct()[:limit]
    )

    if len(personalized_posts) < 10 and len(personalized_posts) < limit:
        candidate_ids = {post.id for post in personalized_posts}
        backfill = base_posts.exclude(id__in=candidate_ids)[:limit - len(personalized_posts)]
        personalized_posts.extend(backfill)

    return personalized_posts


def get_trending_reels(limit=50):
    """Get trending reels based on engagement and recency"""
    
    reels = Post.objects.filter(
        post_type='reel',
        video__isnull=False
    ).annotate(
        engagement=Count('likes')
    ).order_by('-engagement', '-created_at')
    
    return reels[:limit]