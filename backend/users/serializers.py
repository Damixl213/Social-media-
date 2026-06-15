from django.contrib.auth.models import User
from rest_framework import serializers


class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        min_length=8
    )

    class Meta:

        model = User

        fields = [
            'username',
            'email',
            'password'
        ]

    def create(self, validated_data):

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password']
        )

        return user


class UserSearchSerializer(serializers.ModelSerializer):
    """Lightweight serializer for search results"""
    profile_picture = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    total_followers = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'profile_picture',
            'bio',
            'total_followers'
        ]

    def get_profile_picture(self, obj):
        try:
            if obj.profile.profile_picture:
                return obj.profile.profile_picture.url
        except:
            pass
        return None

    def get_bio(self, obj):
        try:
            return obj.profile.bio
        except:
            return ""

    def get_total_followers(self, obj):
        try:
            return obj.profile.total_followers()
        except:
            return 0


class NotificationSerializer(serializers.Serializer):
    """Serializer for notifications"""
    id = serializers.IntegerField()
    notification_type = serializers.CharField()
    actor_username = serializers.SerializerMethodField()
    actor_id = serializers.SerializerMethodField()
    content = serializers.SerializerMethodField()
    post_id = serializers.SerializerMethodField()
    comment_id = serializers.SerializerMethodField()
    is_read = serializers.BooleanField()
    created_at = serializers.DateTimeField()
    
    def get_actor_username(self, obj):
        return obj.actor.username
    
    def get_actor_id(self, obj):
        return obj.actor.id
    
    def get_content(self, obj):
        return obj.get_content()
    
    def get_post_id(self, obj):
        return obj.post.id if obj.post else None
    
    def get_comment_id(self, obj):
        return obj.comment.id if obj.comment else None


class NotificationSettingsSerializer(serializers.Serializer):
    """Serializer for notification settings"""
    email_on_like = serializers.BooleanField()
    email_on_comment = serializers.BooleanField()
    email_on_follow = serializers.BooleanField()
    email_on_repost = serializers.BooleanField()
    in_app_notifications = serializers.BooleanField()