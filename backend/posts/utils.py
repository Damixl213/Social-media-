"""
Utility functions for post ranking and feed algorithms
"""
from django.db.models import Q, F, Count, Case, When, IntegerField
from django.utils import timezone
from datetime import timedelta
from .models import Post


def calculate_engagement_score(post):
    """
    Calculate engagement score for a post.
    Factors: likes, comments, reposts
    Returns a float score.
    """
    likes_score = post.likes.count() * 1.0
    comments_count = post.comment_set.count() * 2.0  # Comments weighted 2x
    reposts_score = post.reposts.count() * 3.0  # Reposts weighted 3x
    
    return likes_score + comments_count + reposts_score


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
    
    total_weight = sum(weights.values())
    score = 0
    
    # 1. Follow score (50%)
    user_following = user.profile.followers.all()
    if post.user in user_following:
        score += weights['follow_weight']
    
    # 2. Interest score (30%)
    user_interests = user.profile.interests.all()
    post_interests = post.interests.all()
    matching_interests = user_interests.intersection(post_interests).count()
    
    if matching_interests > 0:
        interest_score = (matching_interests / max(user_interests.count(), 1)) * weights['interest_weight']
        score += interest_score
    
    # 3. Hashtag score (15%)
    post_hashtags = post.hashtags.all()
    if post_hashtags.exists():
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


def get_personalized_feed(user, limit=10, days=30):
    """Get personalized feed for a user"""
    
    time_window = timezone.now() - timedelta(days=days)
    
    user_interests = user.profile.interests.all()
    user_following = user.profile.followers.all()
    
    # Get posts from time window
    posts = Post.objects.filter(
        created_at__gte=time_window
    )
    
    # Priority 1: Posts from followed users
    if user_following.exists():
        followed_posts = posts.filter(user__in=user_following).order_by('-created_at')
        return followed_posts[:limit]
    
    # Priority 2: Posts matching user interests
    if user_interests.exists():
        interest_posts = posts.filter(interests__in=user_interests).distinct().order_by('-created_at')
        return interest_posts[:limit]
    
    # Fallback: Return newest posts
    return posts.order_by('-created_at')[:limit]


def get_trending_reels(limit=50):
    """Get trending reels based on engagement and recency"""
    
    reels = Post.objects.filter(
        post_type='reel',
        video__isnull=False
    ).annotate(
        engagement=Count('likes')
    ).order_by('-engagement', '-created_at')
    
    return reels[:limit]