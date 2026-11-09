from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Interest, AccountAppeal


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=8
    )
    password2 = serializers.CharField(
        write_only=True,
        min_length=8
    )
    email = serializers.EmailField(required=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    gender = serializers.CharField(required=False, allow_blank=True)
    phone_number = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    interests = serializers.ListField(
        child=serializers.CharField(),
        required=False
    )
    is_private = serializers.BooleanField(required=False, default=False)

    class Meta:
        model = User
        fields = [
            'username',
            'email',
            'password',
            'password2',
            'date_of_birth',
            'gender',
            'phone_number',
            'interests',
            'is_private'
        ]

    def validate_email(self, value):
        email = (value or '').strip().lower()
        if not email:
            raise serializers.ValidationError("Email is required.")
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("This email has already been taken. Please use a different email or log in.")
        return email

    def validate_username(self, value):
        username = (value or '').strip().lower()
        if not username:
            raise serializers.ValidationError("Username is required.")
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError("This username is already taken. Please choose another one.")
        return username

    def validate(self, attrs):
        if attrs.get('password') != attrs.get('password2'):
            raise serializers.ValidationError({
                'password2': 'Passwords do not match.'
            })
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2', None)
        date_of_birth = validated_data.pop('date_of_birth', None)
        gender = validated_data.pop('gender', '')
        phone_number = validated_data.pop('phone_number', None)
        interests_data = validated_data.pop('interests', [])
        is_private = validated_data.pop('is_private', False)

        username = validated_data['username'].strip().lower()
        email = validated_data['email'].strip().lower()

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data['password']
        )

        # Update profile with extra onboarding details
        profile = user.profile
        if date_of_birth:
            profile.date_of_birth = date_of_birth
        if gender:
            profile.gender = gender
        if phone_number:
            profile.phone_number = phone_number
        profile.is_private = bool(is_private)
        profile.save()

        # Add interests
        for interest_name in interests_data:
            if interest_name.strip():
                interest_obj, _ = Interest.objects.get_or_create(name=interest_name.strip())
                profile.interests.add(interest_obj)

        return user


class UserSearchSerializer(serializers.ModelSerializer):
    """Lightweight serializer for search results and suggestions"""
    profile_picture = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    total_followers = serializers.SerializerMethodField()
    is_private = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'profile_picture',
            'bio',
            'total_followers',
            'is_private',
            'is_following'
        ]

    def get_profile_picture(self, obj):
        try:
            if obj.profile.profile_picture:
                return obj.profile.profile_picture.url
        except:
            pass
        return None

    def get_bio(self, obj):
        try:
            return obj.profile.bio
        except:
            return ""

    def get_total_followers(self, obj):
        try:
            return obj.profile.total_followers()
        except:
            return 0

    def get_is_private(self, obj):
        try:
            return obj.profile.is_private
        except:
            return False

    def get_is_following(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated and hasattr(obj, 'profile'):
            return obj.profile.followers.filter(id=request.user.id).exists()
        return False


class NotificationSerializer(serializers.Serializer):
    """Serializer for notifications"""
    id = serializers.IntegerField()
    notification_type = serializers.CharField()
    actor_username = serializers.SerializerMethodField()
    actor_id = serializers.SerializerMethodField()
    actor_profile_picture = serializers.SerializerMethodField()
    content = serializers.SerializerMethodField()
    post_id = serializers.SerializerMethodField()
    comment_id = serializers.SerializerMethodField()
    group_id = serializers.SerializerMethodField()
    group_name = serializers.SerializerMethodField()
    invitation_status = serializers.CharField()
    is_read = serializers.BooleanField()
    created_at = serializers.DateTimeField()
    
    def get_actor_username(self, obj):
        return obj.actor.username
    
    def get_actor_id(self, obj):
        return obj.actor.id

    def get_actor_profile_picture(self, obj):
        try:
            if obj.actor.profile and obj.actor.profile.profile_picture:
                request = self.context.get('request') if hasattr(self, 'context') else None
                if request:
                    return request.build_absolute_uri(obj.actor.profile.profile_picture.url)
                return obj.actor.profile.profile_picture.url
        except:
            pass
        return None
    
    def get_content(self, obj):
        return obj.get_content()
    
    def get_post_id(self, obj):
        return obj.post.id if obj.post else None
    
    def get_comment_id(self, obj):
        return obj.comment.id if obj.comment else None

    def get_group_id(self, obj):
        return obj.group.id if obj.group else None

    def get_group_name(self, obj):
        return obj.group.name if obj.group else None


class NotificationSettingsSerializer(serializers.Serializer):
    """Serializer for notification settings"""
    email_on_like = serializers.BooleanField()
    email_on_comment = serializers.BooleanField()
    email_on_follow = serializers.BooleanField()
    email_on_repost = serializers.BooleanField()
    in_app_notifications = serializers.BooleanField()


class AccountAppealSerializer(serializers.ModelSerializer):
    """Serializer for Account Reactivation Appeals"""
    class Meta:
        model = AccountAppeal
        fields = [
            'id',
            'user',
            'username',
            'email',
            'message',
            'status',
            'admin_notes',
            'created_at',
            'reviewed_at'
        ]
        read_only_fields = ['status', 'admin_notes', 'reviewed_at', 'created_at']
