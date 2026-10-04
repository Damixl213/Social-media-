from django.urls import path
from .views import (
    direct_messages_list,
    direct_message_detail,
    group_chats_list,
    group_message_detail,
    join_group,
    respond_group_invite,
    add_group_member,
    promote_group_admin,
    remove_group_member,
    leave_group
)

urlpatterns = [
    # Direct Messages
    path('direct-chats/', direct_messages_list, name='direct_messages_list'),
    path('direct-chats/<int:chat_id>/', direct_message_detail, name='direct_message_detail'),
    
    # Group Chats
    path('group-chats/', group_chats_list, name='group_chats_list'),
    path('group-chats/<int:group_id>/', group_message_detail, name='group_detail'),
    path('group-chats/<int:group_id>/messages/', group_message_detail, name='group_message_detail'),
    path('group-chats/<int:group_id>/join/', join_group, name='join_group'),
    path('group-chats/<int:group_id>/invitations/<int:notification_id>/respond/', respond_group_invite, name='respond_group_invite'),
    path('group-chats/<int:group_id>/add-member/', add_group_member, name='add_group_member'),
    path('group-chats/<int:group_id>/promote-admin/', promote_group_admin, name='promote_group_admin'),
    path('group-chats/<int:group_id>/remove-member/', remove_group_member, name='remove_group_member'),
    path('group-chats/<int:group_id>/leave/', leave_group, name='leave_group'),
]