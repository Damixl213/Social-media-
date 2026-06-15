from django.urls import path

from .views import (
    get_posts,
    create_post,
    like_post,
    repost_post,
    delete_post,
    feed_posts,
    search_posts,
    search_hashtags,
    search_users,
    search_all,
    reels_feed
)

urlpatterns = [

    # Get all posts
    path('', get_posts),

    # Create post
    path('create/', create_post),

    # Like post
    path('like/<int:post_id>/', like_post),

    # Repost post
    path('repost/<int:post_id>/', repost_post),
    
    #feedback
    
    path('feed/', feed_posts),
    
    # Reels feed
    path('reels-feed/', reels_feed),

    # Delete post
    path('delete/<int:post_id>/', delete_post),
    
    # Search endpoints
    path('search/', search_all),
    path('search/posts/', search_posts),
    path('search/hashtags/', search_hashtags),
    path('search/users/', search_users),
]