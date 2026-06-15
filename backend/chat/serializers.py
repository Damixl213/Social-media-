from rest_framework import serializers
from .models import DirectMessage, Message, GroupChat, GroupMessage
from django.contrib.auth.models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email']


class MessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source='sender.username', read_only=True)
    
    class Meta:
        model = Message
        fields = ['id', 'sender', 'sender_username', 'content', 'is_read', 'created_at']
        read_only_fields = ['id', 'created_at', 'sender']


class DirectMessageSerializer(serializers.ModelSerializer):
    user1_username = serializers.CharField(source='user1.username', read_only=True)
    user2_username = serializers.CharField(source='user2.username', read_only=True)
    messages = MessageSerializer(many=True, read_only=True)
    
    class Meta:
        model = DirectMessage
        fields = ['id', 'user1', 'user1_username', 'user2', 'user2_username', 'messages', 'created_at', 'updated_at']


class GroupMessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source='sender.username', read_only=True)
    
    class Meta:
        model = GroupMessage
        fields = ['id', 'sender', 'sender_username', 'content', 'created_at']
        read_only_fields = ['id', 'created_at', 'sender']


class GroupChatSerializer(serializers.ModelSerializer):
    creator_username = serializers.CharField(source='creator.username', read_only=True)
    members = UserSerializer(many=True, read_only=True)
    messages = GroupMessageSerializer(many=True, read_only=True)
    
    class Meta:
        model = GroupChat
        fields = ['id', 'name', 'creator', 'creator_username', 'members', 'description', 'messages', 'created_at', 'updated_at']