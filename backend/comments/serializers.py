from rest_framework import serializers
from .models import Comment


class CommentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Comment
        fields = ['id', 'post', 'user', 'comment', 'parent', 'toxicity_score', 'created_at']
        read_only_fields = ['user', 'toxicity_score', 'created_at']