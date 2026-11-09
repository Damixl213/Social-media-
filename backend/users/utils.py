from datetime import date
from django.contrib.auth.models import User, AnonymousUser


def user_age(user) -> int:
    """
    Returns the user's age in completed years based on their Profile.date_of_birth.
    Returns 0 for anonymous users, users without a profile, or missing/invalid date_of_birth.
    """
    if not user or isinstance(user, AnonymousUser) or not getattr(user, 'is_authenticated', False):
        return 0

    try:
        profile = getattr(user, 'profile', None)
        if not profile or not profile.date_of_birth:
            return 0

        dob = profile.date_of_birth
        today = date.today()
        # Calculate full years completed
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        return max(0, age)
    except Exception:
        return 0
