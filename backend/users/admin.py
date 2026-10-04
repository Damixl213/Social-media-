from django.contrib import admin
from .models import Profile, Interest, Notification, NotificationSettings, PasswordResetOTP


class ProfileAdmin(admin.ModelAdmin):
    filter_horizontal = ('interests', 'followers')
    list_display = ('user', 'country', 'bio')


admin.site.register(Profile, ProfileAdmin)
admin.site.register(Interest)
admin.site.register(Notification)
admin.site.register(NotificationSettings)


@admin.register(PasswordResetOTP)
class PasswordResetOTPAdmin(admin.ModelAdmin):
    list_display = ("user", "otp", "used", "expires_at", "created_at")
    list_filter = ("used", "created_at")
    search_fields = ("user__username", "user__email", "otp")