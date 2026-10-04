from rest_framework import serializers
from .models import Comment
from django.utils import timezone
from datetime import timedelta


class CommentSerializer(serializers.ModelSerializer):
    username = serializers.SerializerMethodField()
    user_profile_picture = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id',
            'post',
            'user',
            'username',
            'user_profile_picture',
            'comment',
            'parent',
            'toxicity_score',
            'can_edit',
            'can_delete',
            'created_at'
        ]
        read_only_fields = ['user', 'toxicity_score', 'created_at']

    def get_username(self, obj):
        return obj.user.username if obj.user else "Anonymous"

    def get_user_profile_picture(self, obj):
        try:
            if obj.user and obj.user.profile and obj.user.profile.profile_picture:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.user.profile.profile_picture.url)
                return obj.user.profile.profile_picture.url
        except:
            pass
        return None

    def get_can_edit(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            # User must be author and comment must be <= 48 hours old
            is_author = request.user.id == obj.user_id
            within_48h = (timezone.now() - obj.created_at) <= timedelta(hours=48)
            return is_author and within_48h
        return False

    def get_can_delete(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            # Author, Post owner, or staff can delete
            is_author = request.user.id == obj.user_id
            is_post_owner = request.user.id == obj.post.user_id
            return is_author or is_post_owner or request.user.is_staff
        return False