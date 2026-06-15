from django.contrib import admin
from .models import DirectMessage, Message, GroupChat, GroupMessage

@admin.register(DirectMessage)
class DirectMessageAdmin(admin.ModelAdmin):
    list_display = ('user1', 'user2', 'updated_at')
    search_fields = ('user1__username', 'user2__username')

@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('sender', 'direct_message', 'is_read', 'created_at')
    search_fields = ('sender__username',)

@admin.register(GroupChat)
class GroupChatAdmin(admin.ModelAdmin):
    list_display = ('name', 'creator', 'created_at')
    search_fields = ('name',)
    filter_horizontal = ('members',)

@admin.register(GroupMessage)
class GroupMessageAdmin(admin.ModelAdmin):
    list_display = ('sender', 'group', 'created_at')
    search_fields = ('sender__username', 'group__name')