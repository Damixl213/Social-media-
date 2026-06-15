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

    class Meta:

        model = Post

        fields = [
            'id',
            'user',
            'caption',
            'image',
            'video',
            'hashtags',
            'credibility_score',
            'is_fake_news',
            'ai_review',
            'total_likes',
            'total_reposts',
            'created_at',
        ]

        read_only_fields = [
            'user',
            'credibility_score',
            'is_fake_news',
            'ai_review'
        ]