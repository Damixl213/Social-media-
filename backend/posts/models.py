from django.db import models
from django.contrib.auth.models import User
from users.models import Interest


class Hashtag(models.Model):
    name = models.CharField(
        max_length=100,
        unique=True
    )

    def __str__(self):
        return f"#{self.name}"


class Post(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE
    )

    caption = models.TextField(blank=True)

    image = models.ImageField(
        upload_to='posts/images/',
        blank=True,
        null=True
    )

    video = models.FileField(
        upload_to='posts/videos/',
        blank=True,
        null=True
    )

    restricted_image_preview = models.ImageField(
        upload_to='posts/restricted_previews/images/',
        blank=True,
        null=True
    )

    restricted_video_preview = models.ImageField(
        upload_to='posts/restricted_previews/videos/',
        blank=True,
        null=True
    )

    POST_TYPES = (
        ('post', 'Post'),
        ('reel', 'Reel'),
    )
    post_type = models.CharField(
        max_length=20,
        choices=POST_TYPES,
        default='post'
    )

    # Likes system
    likes = models.ManyToManyField(
        User,
        related_name='liked_posts',
        blank=True
    )

    # Repost system
    repost_of = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reposts'
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    # Hashtags
    hashtags = models.ManyToManyField(
        Hashtag,
        blank=True
    )

    interests = models.ManyToManyField(
        Interest,
        blank=True
    )

    # AI moderation fields
    credibility_score = models.FloatField(default=0)
    is_fake_news = models.BooleanField(default=False)
    ai_review = models.TextField(
        blank=True,
        null=True
    )
    min_age = models.PositiveSmallIntegerField(
        default=0
    )
    warning = models.CharField(
        max_length=255,
        blank=True,
        default=''
    )
    moderation = models.JSONField(
        default=dict,
        blank=True
    )

    def total_likes(self):
        return self.likes.count()

    def total_reposts(self):
        return self.reposts.count()

    def __str__(self):
        return self.user.username