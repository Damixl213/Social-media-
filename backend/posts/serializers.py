from rest_framework import serializers
from .models import Post
from .models import (
    Post,
    Hashtag
)


class HashtagSerializer(serializers.ModelSerializer):

    class Meta:

        model = Hashtag

        fields = ['id', 'name']


class PostSerializer(serializers.ModelSerializer):

    hashtags = HashtagSerializer(
        many=True,
        read_only=True
    )

    total_likes = serializers.ReadOnlyField()
    total_reposts = serializers.ReadOnlyField()
    username = serializers.SerializerMethodField()
    user_profile_picture = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_reposted = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()

    class Meta:

        model = Post

        fields = [
            'id',
            'user',
            'username',
            'user_profile_picture',
            'caption',
            'image',
            'video',
            'post_type',
            'hashtags',
            'credibility_score',
            'is_fake_news',
            'ai_review',
            'min_age',
            'warning',
            'moderation',
            'total_likes',
            'total_reposts',
            'is_liked',
            'is_reposted',
            'comments_count',
            'created_at',
        ]

        read_only_fields = [
            'user',
            'credibility_score',
            'is_fake_news',
            'ai_review',
            'min_age',
            'warning',
            'moderation',
        ]

    def get_username(self, obj):
        return obj.user.username if obj.user else "Unknown"

    def get_user_profile_picture(self, obj):
        try:
            if obj.user.profile.profile_picture:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.user.profile.profile_picture.url)
                return obj.user.profile.profile_picture.url
        except:
            pass
        return None

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.likes.filter(id=request.user.id).exists()
        return False

    def get_is_reposted(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Post.objects.filter(user=request.user, repost_of=obj).exists()
        return False

    def get_comments_count(self, obj):
        try:
            return obj.comment_set.count()
        except:
            return 0