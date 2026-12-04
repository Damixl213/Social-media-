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
from .models import Hashtag, Post
from .serializers import PostSerializer
from users.models import Interest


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


class PersonalizedFeedTests(TestCase):
    def setUp(self):
        self.viewer = User.objects.create_user(username="feed-viewer")
        self.client = APIClient()
        self.client.force_authenticate(self.viewer)

    def get_feed_ids(self, page=1):
        response = self.client.get(f"/api/posts/for-you/?page={page}")
        self.assertEqual(response.status_code, 200)
        return [post["id"] for post in response.data["results"]]

    def test_interests_change_the_order_of_personalized_posts(self):
        climate = Interest.objects.create(name="Climate")
        astronomy = Interest.objects.create(name="Astronomy")
        climate_reader = self.viewer
        astronomy_reader = User.objects.create_user(username="astronomy-reader")
        climate_reader.profile.interests.add(climate)
        astronomy_reader.profile.interests.add(astronomy)

        climate_post = Post.objects.create(user=User.objects.create_user(username="climate-author"))
        climate_post.interests.add(climate)
        astronomy_post = Post.objects.create(user=User.objects.create_user(username="astronomy-author"))
        astronomy_post.interests.add(astronomy)

        climate_ids = self.get_feed_ids()
        self.client.force_authenticate(astronomy_reader)
        astronomy_response = self.client.get("/api/posts/for-you/")
        astronomy_ids = [post["id"] for post in astronomy_response.data["results"]]

        self.assertEqual(climate_ids[0], climate_post.id)
        self.assertEqual(astronomy_ids[0], astronomy_post.id)
        self.assertNotEqual(climate_ids[0], astronomy_ids[0])

    def test_followed_author_ranks_above_comparable_stranger(self):
        followed_author = User.objects.create_user(username="followed-author")
        stranger = User.objects.create_user(username="feed-stranger")
        followed_author.profile.followers.add(self.viewer)
        followed_post = Post.objects.create(user=followed_author, caption="Followed post")
        stranger_post = Post.objects.create(user=stranger, caption="Stranger post")

        ids = self.get_feed_ids()

        self.assertLess(ids.index(followed_post.id), ids.index(stranger_post.id))

    def test_private_posts_are_excluded_from_recent_backfill(self):
        private_author = User.objects.create_user(username="private-author")
        private_author.profile.is_private = True
        private_author.profile.save()
        private_post = Post.objects.create(user=private_author, caption="Private post")
        public_author = User.objects.create_user(username="public-author")
        public_posts = [
            Post.objects.create(user=public_author, caption=f"Public post {index}")
            for index in range(12)
        ]

        feed_ids = self.get_feed_ids()

        self.assertNotIn(private_post.id, feed_ids)
        self.assertTrue(set(post.id for post in public_posts).intersection(feed_ids))

    def test_new_user_without_interests_or_follows_sees_recent_public_posts(self):
        public_author = User.objects.create_user(username="recent-public-author")
        recent_posts = [
            Post.objects.create(user=public_author, caption=f"Recent {index}")
            for index in range(3)
        ]

        feed_ids = self.get_feed_ids()

        self.assertEqual(set(feed_ids), {post.id for post in recent_posts})

    def test_pages_after_ranking_have_no_duplicate_posts(self):
        author = User.objects.create_user(username="many-posts-author")
        posts = [
            Post.objects.create(user=author, caption=f"Page post {index}")
            for index in range(25)
        ]

        first_page = self.get_feed_ids(1)
        second_page = self.get_feed_ids(2)

        self.assertEqual(len(first_page), 20)
        self.assertEqual(len(second_page), 5)
        self.assertFalse(set(first_page).intersection(second_page))
        self.assertEqual(set(first_page + second_page), {post.id for post in posts})

    def test_matching_hashtag_assigns_existing_interest_on_post_creation(self):
        interest = Interest.objects.create(name="MarineScience")

        response = self.client.post(
            "/api/posts/create/",
            {"caption": "New finding #marinescience"},
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        created_post = Post.objects.get(id=response.data["id"])
        self.assertTrue(created_post.interests.filter(id=interest.id).exists())
        self.assertTrue(Hashtag.objects.filter(name="marinescience").exists())
