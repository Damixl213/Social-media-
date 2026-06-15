from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.contrib.auth.models import User
from .models import DirectMessage, Message, GroupChat, GroupMessage
from .serializers import DirectMessageSerializer, GroupChatSerializer, MessageSerializer, GroupMessageSerializer


# =====================
# DIRECT MESSAGES
# =====================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def direct_messages_list(request):
    """List all direct chats or create new one"""
    
    if request.method == 'GET':
        # Get all chats for current user
        chats = DirectMessage.objects.filter(
            user1=request.user
        ) | DirectMessage.objects.filter(
            user2=request.user
        )
        serializer = DirectMessageSerializer(chats, many=True)
        return Response(serializer.data)
    
    elif request.method == 'POST':
        # Create new direct chat
        other_user_id = request.data.get('user_id')
        other_user = get_object_or_404(User, id=other_user_id)
        
        # Prevent self-chat
        if request.user == other_user:
            return Response(
                {'error': 'Cannot chat with yourself'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Create or get existing chat
        chat, created = DirectMessage.objects.get_or_create(
            user1=request.user,
            user2=other_user
        )
        
        serializer = DirectMessageSerializer(chat)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def direct_message_detail(request, chat_id):
    """Get messages in a chat or send new message"""
    
    chat = get_object_or_404(DirectMessage, id=chat_id)
    
    # Check if user is part of this chat
    if request.user != chat.user1 and request.user != chat.user2:
        return Response(
            {'error': 'Not authorized'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    if request.method == 'GET':
        messages = chat.messages.all()
        serializer = MessageSerializer(messages, many=True)
        return Response(serializer.data)
    
    elif request.method == 'POST':
        content = request.data.get('content')
        
        if not content:
            return Response(
                {'error': 'Content cannot be empty'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        message = Message.objects.create(
            direct_message=chat,
            sender=request.user,
            content=content
        )
        
        serializer = MessageSerializer(message)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# =====================
# GROUP CHATS
# =====================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def group_chats_list(request):
    """List all group chats or create new one"""
    
    if request.method == 'GET':
        groups = GroupChat.objects.filter(members=request.user)
        serializer = GroupChatSerializer(groups, many=True)
        return Response(serializer.data)
    
    elif request.method == 'POST':
        name = request.data.get('name')
        description = request.data.get('description', '')
        member_ids = request.data.get('member_ids', [])
        
        if not name:
            return Response(
                {'error': 'Group name required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        group = GroupChat.objects.create(
            name=name,
            creator=request.user,
            description=description
        )
        
        # Add creator as member
        group.members.add(request.user)
        
        # Add other members
        for member_id in member_ids:
            member = get_object_or_404(User, id=member_id)
            group.members.add(member)
        
        serializer = GroupChatSerializer(group)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def group_message_detail(request, group_id):
    """Get messages in group or send new message"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    # Check if user is member of group
    if request.user not in group.members.all():
        return Response(
            {'error': 'Not a member of this group'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    if request.method == 'GET':
        messages = group.messages.all()
        serializer = GroupMessageSerializer(messages, many=True)
        return Response(serializer.data)
    
    elif request.method == 'POST':
        content = request.data.get('content')
        
        if not content:
            return Response(
                {'error': 'Content cannot be empty'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        message = GroupMessage.objects.create(
            group=group,
            sender=request.user,
            content=content
        )
        
        serializer = GroupMessageSerializer(message)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_group_member(request, group_id):
    """Add member to group"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    # Only creator can add members
    if request.user != group.creator:
        return Response(
            {'error': 'Only creator can add members'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    user_id = request.data.get('user_id')
    user = get_object_or_404(User, id=user_id)
    
    group.members.add(user)
    
    serializer = GroupChatSerializer(group)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def remove_group_member(request, group_id):
    """Remove member from group"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    # Only creator can remove members
    if request.user != group.creator:
        return Response(
            {'error': 'Only creator can remove members'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    user_id = request.data.get('user_id')
    user = get_object_or_404(User, id=user_id)
    
    group.members.remove(user)
    
    serializer = GroupChatSerializer(group)
    return Response(serializer.data)