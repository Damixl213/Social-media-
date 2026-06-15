from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Comment
from .serializers import CommentSerializer


@api_view(['GET'])
def get_comments(request):

    comments = Comment.objects.all().order_by('-created_at')

    serializer = CommentSerializer(comments, many=True)

    return Response(serializer.data)


@api_view(['POST'])
def create_comment(request):

    serializer = CommentSerializer(data=request.data)

    if serializer.is_valid():
        comment = serializer.save(user=request.user)
        
        # Create comment notification
        if comment.post.user != comment.user:
            from users.models import Notification
            Notification.objects.create(
                user=comment.post.user,
                notification_type='comment',
                actor=comment.user,
                post=comment.post,
                comment=comment
            )

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )
    
 
