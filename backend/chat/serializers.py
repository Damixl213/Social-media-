from rest_framework import serializers
from .models import DirectMessage, Message, GroupChat, GroupMessage
from django.contrib.auth.models import User


class ChatUserSerializer(serializers.ModelSerializer):
    profile_picture = serializers.SerializerMethodField()
    is_following_creator = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email', 'profile_picture', 'is_following_creator']

    def get_profile_picture(self, obj):
        try:
            if obj.profile and obj.profile.profile_picture:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.profile.profile_picture.url)
                return obj.profile.profile_picture.url
        except:
            pass
        return None

    def get_is_following_creator(self, obj):
        creator_user = self.context.get('creator_user')
        if creator_user and hasattr(creator_user, 'profile'):
            return creator_user.profile.followers.filter(id=obj.id).exists()
        return False


class MessageSerializer(serializers.ModelSerializer):
    sender = ChatUserSerializer(read_only=True)
    sender_username = serializers.CharField(source='sender.username', read_only=True)
    sender_profile_picture = serializers.SerializerMethodField()
    voice_note = serializers.SerializerMethodField()
    
    class Meta:
        model = Message
        fields = [
            'id',
            'sender',
            'sender_username',
            'sender_profile_picture',
            'content',
            'voice_note',
            'is_read',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'sender']

    def get_sender_profile_picture(self, obj):
        try:
            if obj.sender and obj.sender.profile and obj.sender.profile.profile_picture:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.sender.profile.profile_picture.url)
                return obj.sender.profile.profile_picture.url
        except:
            pass
        return None

    def get_voice_note(self, obj):
        if obj.voice_note:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.voice_note.url)
            return obj.voice_note.url
        return None


class DirectMessageSerializer(serializers.ModelSerializer):
    user1 = ChatUserSerializer(read_only=True)
    user2 = ChatUserSerializer(read_only=True)
    user1_username = serializers.CharField(source='user1.username', read_only=True)
    user2_username = serializers.CharField(source='user2.username', read_only=True)
    last_message = serializers.SerializerMethodField()
    
    class Meta:
        model = DirectMessage
        fields = [
            'id',
            'user1',
            'user1_username',
            'user2',
            'user2_username',
            'last_message',
            'created_at',
            'updated_at'
        ]

    def get_last_message(self, obj):
        last_msg = obj.messages.order_by('-created_at').first()
        if last_msg:
            return {
                'id': last_msg.id,
                'content': last_msg.content,
                'has_voice_note': bool(last_msg.voice_note),
                'sender_id': last_msg.sender.id,
                'sender_username': last_msg.sender.username,
                'created_at': last_msg.created_at,
            }
        return None


class GroupMessageSerializer(serializers.ModelSerializer):
    sender = ChatUserSerializer(read_only=True)
    sender_username = serializers.CharField(source='sender.username', read_only=True)
    sender_profile_picture = serializers.SerializerMethodField()
    voice_note = serializers.SerializerMethodField()
    is_announcement = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = GroupMessage
        fields = [
            'id',
            'sender',
            'sender_username',
            'sender_profile_picture',
            'content',
            'voice_note',
            'is_announcement',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'sender', 'is_announcement']

    def get_sender_profile_picture(self, obj):
        try:
            if obj.sender and obj.sender.profile and obj.sender.profile.profile_picture:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.sender.profile.profile_picture.url)
                return obj.sender.profile.profile_picture.url
        except:
            pass
        return None

    def get_voice_note(self, obj):
        if obj.voice_note:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.voice_note.url)
            return obj.voice_note.url
        return None


class GroupChatSerializer(serializers.ModelSerializer):
    creator = ChatUserSerializer(read_only=True)
    creator_username = serializers.CharField(source='creator.username', read_only=True)
    members = ChatUserSerializer(many=True, read_only=True)
    admins = ChatUserSerializer(many=True, read_only=True)
    group_icon = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    members_count = serializers.SerializerMethodField()
    is_admin = serializers.SerializerMethodField()
    is_creator = serializers.SerializerMethodField()
    is_member = serializers.SerializerMethodField()
    
    class Meta:
        model = GroupChat
        fields = [
            'id',
            'name',
            'creator',
            'creator_username',
            'members',
            'admins',
            'members_count',
            'description',
            'group_icon',
            'is_public',
            'is_active',
            'is_admin',
            'is_creator',
            'is_member',
            'last_message',
            'created_at',
            'updated_at'
        ]

    def get_group_icon(self, obj):
        if obj.group_icon:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.group_icon.url)
            return obj.group_icon.url
        return None

    def get_members_count(self, obj):
        return obj.members.count()

    def get_is_admin(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.is_admin(request.user)
        return False

    def get_is_creator(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.creator == request.user
        return False

    def get_is_member(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.members.filter(id=request.user.id).exists()
        return False

    def get_last_message(self, obj):
        last_msg = obj.messages.order_by('-created_at').first()
        if last_msg:
            return {
                'id': last_msg.id,
                'content': last_msg.content,
                'has_voice_note': bool(last_msg.voice_note),
                'is_announcement': last_msg.is_announcement,
                'sender_id': last_msg.sender.id,
                'sender_username': last_msg.sender.username,
                'created_at': last_msg.created_at,
            }
        return None