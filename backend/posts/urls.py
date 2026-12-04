from django.urls import path

from .views import (
    get_posts,
    create_post,
    like_post,
    repost_post,
    delete_post,
    feed_posts,
    for_you_feed,
    search_posts,
    search_hashtags,
    search_users,
    search_all,
    reels_feed,
)

urlpatterns = [
    # Get all posts
    path('', get_posts, name='get_posts'),

    # Create post
    path('create/', create_post, name='create_post'),

    # Like post
    path('like/<int:post_id>/', like_post, name='like_post'),

    # Repost post
    path('repost/<int:post_id>/', repost_post, name='repost_post'),
    
    # Feed
    path('feed/', feed_posts, name='feed_posts'),
    path('for-you/', for_you_feed, name='for_you_feed'),
    
    # Reels feed
    path('reels-feed/', reels_feed, name='reels_feed'),

    # Delete post
    path('delete/<int:post_id>/', delete_post, name='delete_post'),
    
    # Search endpoints
    path('search/', search_all, name='search_all'),
    path('search/posts/', search_posts, name='search_posts'),
    path('search/hashtags/', search_hashtags, name='search_hashtags'),
    path('search/users/', search_users, name='search_users'),
]