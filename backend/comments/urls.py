from django.urls import path
from .views import (
    get_comments,
    create_comment,
    edit_comment,
    delete_comment
)

urlpatterns = [
    path('', get_comments, name='get_comments'),
    path('create/', create_comment, name='create_comment'),
    path('<int:comment_id>/edit/', edit_comment, name='edit_comment'),
    path('<int:comment_id>/delete/', delete_comment, name='delete_comment'),
]