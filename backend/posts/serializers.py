from rest_framework import serializers
from .models import Post
from .models import (
    Post,
    Hashtag
)
from users.utils import user_age


class HashtagSerializer(serializers.ModelSerializer):

    class Meta:

        model = Hashtag

        fields = ['id', 'name']


class PostSerializer(serializers.ModelSerializer):

    hashtags = HashtagSerializer(
        many=True,
        read_only=True
    )

    total_likes = serializers.SerializerMethodField()
    total_reposts = serializers.SerializerMethodField()
    username = serializers.SerializerMethodField()
    user_profile_picture = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_reposted = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    content_restricted = serializers.SerializerMethodField()
    age_restriction_message = serializers.SerializerMethodField()
    restricted_image_preview = serializers.SerializerMethodField()
    restricted_video_preview = serializers.SerializerMethodField()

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
            'content_restricted',
            'age_restriction_message',
            'restricted_image_preview',
            'restricted_video_preview',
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

    def validate(self, attrs):
        caption = attrs.get('caption', getattr(self.instance, 'caption', ''))
        image = attrs.get('image', getattr(self.instance, 'image', None))
        video = attrs.get('video', getattr(self.instance, 'video', None))
        if not str(caption or '').strip() and not image and not video:
            raise serializers.ValidationError(
                'Add a caption or upload an image or video.'
            )
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data['content_restricted']:
            data['caption'] = ''
            data['image'] = None
            data['video'] = None
            data['hashtags'] = []
            data['moderation'] = {}
        return data

    def _is_content_restricted(self, obj):
        request = self.context.get('request')
        viewer = request.user if request else None
        return obj.min_age > 0 and user_age(viewer) < obj.min_age

    def get_content_restricted(self, obj):
        return self._is_content_restricted(obj)

    def get_age_restriction_message(self, obj):
        if self._is_content_restricted(obj):
            return (
                "You cannot view this content because of your age. "
                f"You must be {obj.min_age} or older."
            )
        return None

    def _get_preview_url(self, obj, field_name):
        if not self._is_content_restricted(obj):
            return None
        preview = getattr(obj, field_name)
        if not preview:
            return None
        url = preview.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url

    def get_restricted_image_preview(self, obj):
        return self._get_preview_url(obj, 'restricted_image_preview')

    def get_restricted_video_preview(self, obj):
        return self._get_preview_url(obj, 'restricted_video_preview')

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
        if hasattr(obj, '_feed_is_liked'):
            return obj._feed_is_liked
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.likes.filter(id=request.user.id).exists()
        return False

    def get_total_likes(self, obj):
        if hasattr(obj, '_feed_likes_count'):
            return obj._feed_likes_count
        return obj.total_likes()

    def get_is_reposted(self, obj):
        if hasattr(obj, '_feed_is_reposted'):
            return obj._feed_is_reposted
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Post.objects.filter(user=request.user, repost_of=obj).exists()
        return False

    def get_total_reposts(self, obj):
        if hasattr(obj, '_feed_reposts_count'):
            return obj._feed_reposts_count
        return obj.total_reposts()

    def get_comments_count(self, obj):
        if hasattr(obj, '_feed_comments_count'):
            return obj._feed_comments_count
        try:
            return obj.comment_set.count()
        except:
            return 0