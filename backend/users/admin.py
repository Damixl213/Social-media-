from django.contrib import admin
from .models import Profile, Interest, Notification, NotificationSettings


class ProfileAdmin(admin.ModelAdmin):
    filter_horizontal = ('interests', 'followers')
    list_display = ('user', 'country', 'bio')


admin.site.register(Profile, ProfileAdmin)
admin.site.register(Interest)
admin.site.register(Notification)
admin.site.register(NotificationSettings)