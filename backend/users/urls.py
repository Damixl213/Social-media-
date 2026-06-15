from django.urls import path

from .views import (
    test_api,
    follow_user,
    register_user,
    get_notifications,
    get_unread_notifications_count,
    mark_notification_as_read,
    mark_all_notifications_as_read,
    delete_notification,
    delete_all_notifications,
    notification_settings
)

urlpatterns = [

    # Test API
    path(
        'test/',
        test_api
    ),
    
    # Registeration 
    path(
        'register/',
        register_user
    ),

    # Follow / Unfollow
    path(
        'follow/<int:user_id>/',
        follow_user
    ),
    
    # Notification endpoints
    path(
        'notifications/',
        get_notifications
    ),
    
    path(
        'notifications/unread-count/',
        get_unread_notifications_count
    ),
    
    path(
        'notifications/<int:notification_id>/read/',
        mark_notification_as_read
    ),
    
    path(
        'notifications/read-all/',
        mark_all_notifications_as_read
    ),
    
    path(
        'notifications/<int:notification_id>/delete/',
        delete_notification
    ),
    
    path(
        'notifications/delete-all/',
        delete_all_notifications
    ),
    
    path(
        'notification-settings/',
        notification_settings
    ),
]