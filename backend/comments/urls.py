from django.urls import path

from .views import (
    get_comments,
    create_comment
)

urlpatterns = [
    path('', get_comments),
    path('create/', create_comment),
]