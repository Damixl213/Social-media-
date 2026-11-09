from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.contrib.auth.models import User
from django.db.models import Q
from .models import DirectMessage, Message, GroupChat, GroupMessage
from .serializers import (
    DirectMessageSerializer,
    GroupChatSerializer,
    MessageSerializer,
    GroupMessageSerializer
)
from users.models import Notification


# =====================
# DIRECT MESSAGES
# =====================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def direct_messages_list(request):
    """List all direct chats for the authenticated user or create/find a new one"""
    
    if request.method == 'GET':
        chats = DirectMessage.objects.filter(
            Q(user1=request.user) | Q(user2=request.user)
        ).select_related('user1', 'user2', 'user1__profile', 'user2__profile').prefetch_related('messages')
        
        serializer = DirectMessageSerializer(chats, many=True, context={'request': request})
        return Response(serializer.data)
    
    elif request.method == 'POST':
        other_user_id = request.data.get('user_id')
        other_username = request.data.get('username')
        
        if other_user_id:
            other_user = get_object_or_404(User, id=other_user_id)
        elif other_username:
            other_user = get_object_or_404(User, username=other_username)
        else:
            return Response({'error': 'user_id or username required'}, status=status.HTTP_400_BAD_REQUEST)
        
        if request.user == other_user:
            return Response(
                {'error': 'Cannot start a direct chat with yourself'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        chat = DirectMessage.objects.filter(
            Q(user1=request.user, user2=other_user) | Q(user1=other_user, user2=request.user)
        ).first()
        
        if not chat:
            chat = DirectMessage.objects.create(
                user1=request.user,
                user2=other_user
            )
        
        serializer = DirectMessageSerializer(chat, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def direct_message_detail(request, chat_id):
    """Get messages in a direct chat or send a new text/voice note message"""
    
    chat = get_object_or_404(DirectMessage, id=chat_id)
    
    if request.user != chat.user1 and request.user != chat.user2:
        return Response(
            {'error': 'Not authorized to view or send messages in this chat'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    if request.method == 'GET':
        chat.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        messages = chat.messages.select_related('sender', 'sender__profile').all()
        serializer = MessageSerializer(messages, many=True, context={'request': request})
        return Response(serializer.data)
    
    elif request.method == 'POST':
        content = request.data.get('content', '').strip()
        voice_note = request.FILES.get('voice_note') or request.FILES.get('audio')
        
        if not content and not voice_note:
            return Response(
                {'error': 'Message cannot be empty. Please provide text or a voice note.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        message = Message.objects.create(
            direct_message=chat,
            sender=request.user,
            content=content,
            voice_note=voice_note
        )
        
        chat.save(update_fields=['updated_at'])
        serializer = MessageSerializer(message, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# =====================
# GROUP CHATS
# =====================

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def group_chats_list(request):
    """List joined groups, discover public groups, or create a new group"""
    
    if request.method == 'GET':
        discover = request.query_params.get('discover', 'false').lower() == 'true'
        search_query = request.query_params.get('search', '').strip()
        
        if discover:
            # Discover public groups
            groups = GroupChat.objects.filter(is_public=True)
            if search_query:
                groups = groups.filter(Q(name__icontains=search_query) | Q(description__icontains=search_query))
        else:
            # Joined groups
            groups = GroupChat.objects.filter(members=request.user)
            if search_query:
                groups = groups.filter(name__icontains=search_query)
                
        groups = groups.select_related('creator', 'creator__profile').prefetch_related('members', 'admins', 'messages')
        serializer = GroupChatSerializer(groups, many=True, context={'request': request})
        return Response(serializer.data)
    
    elif request.method == 'POST':
        name = request.data.get('name', '').strip()
        description = request.data.get('description', '').strip()
        group_icon = request.FILES.get('group_icon')
        
        is_public_val = request.data.get('is_public', True)
        if isinstance(is_public_val, bool):
            is_public = is_public_val
        elif isinstance(is_public_val, str):
            is_public = is_public_val.lower() in ['true', '1', 't', 'yes']
        else:
            is_public = True

        member_ids = request.data.get('member_ids', [])
        if isinstance(member_ids, str):
            import json
            try:
                member_ids = json.loads(member_ids)
            except:
                member_ids = [int(x.strip()) for x in member_ids.split(',') if x.strip().isdigit()]
        elif not isinstance(member_ids, list):
            member_ids = []
        
        if not name:
            return Response(
                {'error': 'Group name is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        group = GroupChat.objects.create(
            name=name,
            creator=request.user,
            description=description,
            group_icon=group_icon,
            is_public=is_public
        )
        
        # Creator is member and admin
        group.members.add(request.user)
        group.admins.add(request.user)
        
        # Send group invite notifications to initial members
        for member_id in member_ids:
            try:
                invited_user = User.objects.get(id=member_id)
                if invited_user != request.user:
                    Notification.objects.create(
                        user=invited_user,
                        actor=request.user,
                        notification_type='group_invite',
                        group=group,
                        invitation_status='pending'
                    )
            except:
                pass
        
        serializer = GroupChatSerializer(group, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def join_group(request, group_id):
    """Join a public group directly; automatically follows the group creator"""
    group = get_object_or_404(GroupChat, id=group_id)
    
    if not group.is_public and request.user != group.creator:
        return Response({'error': 'This group is private. You need an invitation to join.'}, status=status.HTTP_403_FORBIDDEN)
        
    if request.user in group.members.all():
        return Response({'message': 'Already a member of this group'}, status=status.HTTP_200_OK)
        
    # Add member
    group.members.add(request.user)
    
    # Auto-follow the creator if not already following and not self
    if group.creator != request.user and hasattr(group.creator, 'profile'):
        if not group.creator.profile.followers.filter(id=request.user.id).exists():
            group.creator.profile.followers.add(request.user)
            # Create follow notification for creator
            Notification.objects.create(
                user=group.creator,
                actor=request.user,
                notification_type='follow',
                group=group
            )
            
    serializer = GroupChatSerializer(group, context={'request': request})
    return Response({
        'message': f"Joined '{group.name}' and followed creator @{group.creator.username}",
        'group': serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def respond_group_invite(request, group_id, notification_id):
    """Accept or decline a group invitation notification"""
    group = get_object_or_404(GroupChat, id=group_id)
    notification = get_object_or_404(Notification, id=notification_id, user=request.user, group=group)
    
    action = request.data.get('action', '').lower()
    
    if action == 'accept':
        group.members.add(request.user)
        notification.invitation_status = 'accepted'
        notification.is_read = True
        notification.save()
        
        # Auto-follow the creator if not already following
        if group.creator != request.user and hasattr(group.creator, 'profile'):
            if not group.creator.profile.followers.filter(id=request.user.id).exists():
                group.creator.profile.followers.add(request.user)
                Notification.objects.create(
                    user=group.creator,
                    actor=request.user,
                    notification_type='follow',
                    group=group
                )
                
        serializer = GroupChatSerializer(group, context={'request': request})
        return Response({
            'message': f"Joined '{group.name}' and followed creator @{group.creator.username}",
            'group': serializer.data
        }, status=status.HTTP_200_OK)
        
    elif action == 'decline':
        notification.invitation_status = 'declined'
        notification.is_read = True
        notification.save()
        return Response({'message': 'Invitation declined'}, status=status.HTTP_200_OK)
        
    return Response({'error': "Invalid action. Use 'accept' or 'decline'."}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def group_message_detail(request, group_id):
    """Get messages in group or send new text/voice note message with @everyone detection"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    # Check if user is member of group
    if request.user not in group.members.all():
        return Response(
            {'error': 'You are not a member of this group'},
            status=status.HTTP_403_FORBIDDEN
        )

    if not group.is_active:
        return Response(
            {'error': 'This group is temporarily disabled because the creator account is inactive.'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    if request.method == 'GET':
        messages = group.messages.select_related('sender', 'sender__profile').all()
        serializer = GroupMessageSerializer(messages, many=True, context={'request': request})
        return Response(serializer.data)
    
    elif request.method == 'POST':
        content = request.data.get('content', '').strip()
        voice_note = request.FILES.get('voice_note') or request.FILES.get('audio')
        
        if not content and not voice_note:
            return Response(
                {'error': 'Message content or voice note required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        is_admin_user = group.is_admin(request.user)
        is_announcement = False
        
        # Check for @everyone or @all announcement tag
        if is_admin_user and content and ('@everyone' in content.lower() or '@all' in content.lower()):
            is_announcement = True
        
        message = GroupMessage.objects.create(
            group=group,
            sender=request.user,
            content=content,
            voice_note=voice_note,
            is_announcement=is_announcement
        )
        
        group.save(update_fields=['updated_at'])
        
        # Broadcast notification if announcement tag was used
        if is_announcement:
            for member in group.members.exclude(id=request.user.id):
                Notification.objects.create(
                    user=member,
                    actor=request.user,
                    notification_type='group_tag',
                    group=group
                )
        
        serializer = GroupMessageSerializer(message, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_group_member(request, group_id):
    """Invite member(s) to group via notification"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    if request.user not in group.members.all():
        return Response(
            {'error': 'Only existing group members can invite participants'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    user_id = request.data.get('user_id')
    user_ids = request.data.get('user_ids', [])
    
    if user_id:
        user_ids.append(user_id)
        
    if not user_ids:
        return Response({'error': 'No user_id provided'}, status=status.HTTP_400_BAD_REQUEST)
    
    invited_count = 0
    for uid in user_ids:
        try:
            target_user = User.objects.get(id=uid)
            if target_user != request.user and target_user not in group.members.all():
                Notification.objects.create(
                    user=target_user,
                    actor=request.user,
                    notification_type='group_invite',
                    group=group,
                    invitation_status='pending'
                )
                invited_count += 1
        except User.DoesNotExist:
            pass
    
    return Response({
        'message': f'Invitation sent to {invited_count} user(s). They will join once accepted.'
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def promote_group_admin(request, group_id):
    """Promote or demote group admin (creator only)"""
    group = get_object_or_404(GroupChat, id=group_id)
    
    if request.user != group.creator:
        return Response({'error': 'Only the group creator can promote or demote admins'}, status=status.HTTP_403_FORBIDDEN)
        
    user_id = request.data.get('user_id')
    action = request.data.get('action', 'promote') # 'promote' or 'demote'
    target_user = get_object_or_404(User, id=user_id)
    
    if target_user == group.creator:
        return Response({'error': 'Creator is always admin'}, status=status.HTTP_400_BAD_REQUEST)
        
    if action == 'promote':
        group.admins.add(target_user)
        msg = f"Promoted @{target_user.username} to Admin"
    else:
        group.admins.remove(target_user)
        msg = f"Demoted @{target_user.username} from Admin"
        
    serializer = GroupChatSerializer(group, context={'request': request})
    return Response({
        'message': msg,
        'group': serializer.data
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def remove_group_member(request, group_id):
    """Kick member from group (creator or admin)"""
    
    group = get_object_or_404(GroupChat, id=group_id)
    
    if not group.is_admin(request.user):
        return Response(
            {'error': 'Only group admins or the creator can remove members'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    user_id = request.data.get('user_id')
    target_user = get_object_or_404(User, id=user_id)
    
    if target_user == group.creator:
        return Response({'error': 'Creator cannot be removed from group'}, status=status.HTTP_400_BAD_REQUEST)
        
    # Non-creator admins cannot remove other admins
    if request.user != group.creator and group.admins.filter(id=target_user.id).exists():
        return Response({'error': 'Only creator can remove other admins'}, status=status.HTTP_403_FORBIDDEN)
        
    group.members.remove(target_user)
    group.admins.remove(target_user)
    
    serializer = GroupChatSerializer(group, context={'request': request})
    return Response({
        'message': f'Kicked @{target_user.username} from group',
        'group': serializer.data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def leave_group(request, group_id):
    """Leave group chat"""
    group = get_object_or_404(GroupChat, id=group_id)
    
    if request.user not in group.members.all():
        return Response({'error': 'Not a member of this group'}, status=status.HTTP_400_BAD_REQUEST)
        
    group.members.remove(request.user)
    group.admins.remove(request.user)
    
    return Response({'message': 'Left group successfully'}, status=status.HTTP_200_OK)