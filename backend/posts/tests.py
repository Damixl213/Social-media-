from io import BytesIO
from datetime import date
import tempfile
from unittest.mock import MagicMock, patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings
import numpy as np
from PIL import Image
from rest_framework.test import APIClient

from .media_previews import create_restricted_preview
from .models import Post
from .serializers import PostSerializer


class CreatePostModerationTests(TestCase):
    def setUp(self):
        self.media_directory = tempfile.TemporaryDirectory()
        self.media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        self.media_settings.enable()
        self.user = User.objects.create_user(username="moderation-test")
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def tearDown(self):
        self.media_settings.disable()
        self.media_directory.cleanup()

    def image_upload(self):
        buffer = BytesIO()
        Image.new("RGB", (2, 2), color="white").save(buffer, format="JPEG")
        return SimpleUploadedFile(
            "test.jpg",
            buffer.getvalue(),
            content_type="image/jpeg",
        )

    @patch("posts.views.moderate_uploaded_media")
    def test_explicit_image_is_rejected_before_post_is_saved(self, moderate):
        moderate.return_value = (
            {},
            {
                "allowed": False,
                "block_reason": "This type of content cannot be posted.",
                "min_age": 0,
                "warning": "",
                "moderation_data": {},
            },
        )

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "Test post", "image": self.image_upload()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["error"], "This type of content cannot be posted.")
        self.assertEqual(Post.objects.count(), 0)
        moderate.assert_called_once()

    @patch("posts.views.moderate_uploaded_media")
    def test_safety_service_outage_does_not_publish_media(self, moderate):
        from ai_moderation.media_moderation import MediaModerationUnavailable

        moderate.side_effect = MediaModerationUnavailable(
            "Roboflow serverless inference has no available credits."
        )

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "Test post", "image": self.image_upload()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 503)
        self.assertIn("credits", response.data["error"])
        self.assertEqual(Post.objects.count(), 0)

    @patch("posts.views.moderate_uploaded_media")
    def test_approved_media_stores_moderation_policy(self, moderate):
        moderate.return_value = (
            {},
            {
                "allowed": True,
                "block_reason": None,
                "min_age": 20,
                "warning": "This content is restricted to viewers aged 20 and older.",
                "moderation_data": {
                    "media_type": "image",
                    "rules": ["nudity_age_gate:nudity(0.90)"],
                },
            },
        )

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "Test post", "image": self.image_upload()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        post = Post.objects.get()
        self.assertEqual(post.min_age, 20)
        self.assertEqual(post.warning, "This content is restricted to viewers aged 20 and older.")
        self.assertEqual(len(post.moderation["media_checks"]), 1)
        self.assertTrue(post.restricted_image_preview)
        self.assertTrue(response.data["content_restricted"])
        self.assertIsNone(response.data["image"])
        self.assertTrue(response.data["restricted_image_preview"])

    @patch("posts.views.moderate_uploaded_media")
    def test_image_post_can_have_blank_caption(self, moderate):
        moderate.return_value = (
            {},
            {
                "allowed": True,
                "block_reason": None,
                "min_age": 0,
                "warning": "",
                "moderation_data": {},
            },
        )

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "", "image": self.image_upload()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Post.objects.get().caption, "")
        moderate.assert_called_once()

    @patch("posts.views.moderate_uploaded_media")
    def test_video_post_bypasses_image_moderation(self, moderate):
        video = SimpleUploadedFile(
            "test.mp4",
            b"video bytes",
            content_type="video/mp4",
        )

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "Video post", "video": video},
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        post = Post.objects.get()
        self.assertEqual(post.min_age, 0)
        self.assertEqual(post.moderation, {})
        moderate.assert_not_called()

    def test_post_without_caption_or_media_is_rejected(self):
        response = self.client.post(
            "/api/posts/create/",
            {"caption": ""},
            format="multipart",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("Add a caption or upload an image or video.", str(response.data))
        self.assertEqual(Post.objects.count(), 0)

    def test_caption_only_post_can_be_deleted(self):
        post = Post.objects.create(user=self.user, caption="Text-only post")

        response = self.client.delete(f"/api/posts/delete/{post.id}/")

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Post.objects.filter(id=post.id).exists())


class PostAgeGateSerializationTests(TestCase):
    def setUp(self):
        self.author = User.objects.create_user(username="age-gate-author")
        self.post = Post.objects.create(
            user=self.author,
            caption="Sensitive media caption",
            min_age=20,
        )
        self.post.image.save("restricted.jpg", self.image_upload(), save=True)
        self.post.restricted_image_preview.save(
            "preview.jpg",
            self.image_upload(),
            save=True,
        )

    def image_upload(self):
        buffer = BytesIO()
        Image.new("RGB", (4, 4), color="gray").save(buffer, format="JPEG")
        return SimpleUploadedFile(
            "test.jpg",
            buffer.getvalue(),
            content_type="image/jpeg",
        )

    def serialize_for(self, viewer):
        request = RequestFactory().get("/")
        request.user = viewer
        return PostSerializer(self.post, context={"request": request}).data

    def test_under_20_receives_only_blurred_preview_and_notice(self):
        viewer = User.objects.create_user(username="under-20")
        viewer.profile.date_of_birth = date(date.today().year - 19, 1, 1)
        viewer.profile.save()

        data = self.serialize_for(viewer)

        self.assertTrue(data["content_restricted"])
        self.assertIsNone(data["image"])
        self.assertIsNone(data["video"])
        self.assertEqual(data["caption"], "")
        self.assertEqual(data["hashtags"], [])
        self.assertIn("20 or older", data["age_restriction_message"])
        self.assertTrue(data["restricted_image_preview"])

    def test_20_year_old_receives_nudity_age_restricted_media(self):
        viewer = User.objects.create_user(username="age-20")
        viewer.profile.date_of_birth = date(date.today().year - 20, 1, 1)
        viewer.profile.save()

        data = self.serialize_for(viewer)

        self.assertFalse(data["content_restricted"])
        self.assertTrue(data["image"])
        self.assertIsNone(data["restricted_image_preview"])

    def test_18_year_old_can_view_18_plus_media(self):
        self.post.min_age = 18
        self.post.save()
        viewer = User.objects.create_user(username="age-18")
        viewer.profile.date_of_birth = date(date.today().year - 18, 1, 1)
        viewer.profile.save()

        data = self.serialize_for(viewer)

        self.assertFalse(data["content_restricted"])
        self.assertTrue(data["image"])


class RestrictedMediaPreviewTests(SimpleTestCase):
    @patch("posts.media_previews.cv2.VideoCapture")
    def test_video_preview_is_a_blurred_jpeg_from_a_decoded_frame(self, video_capture):
        capture = MagicMock()
        capture.isOpened.return_value = True
        capture.read.return_value = (True, np.zeros((8, 8, 3), dtype=np.uint8))
        video_capture.return_value = capture
        uploaded = SimpleUploadedFile("test.mp4", b"video bytes")

        preview = create_restricted_preview(uploaded, "video")

        with Image.open(BytesIO(preview.read())) as preview_image:
            self.assertEqual(preview_image.format, "JPEG")
        self.assertEqual(uploaded.tell(), 0)
        capture.release.assert_called_once()
