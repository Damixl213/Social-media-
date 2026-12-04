import os
from unittest.mock import MagicMock, patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase

from .media_moderation import MediaModerationUnavailable, moderate_uploaded_media
from .views import _call_gemini_api, call_litellm_with_fallback
from .policy import evaluate_frame_policy, evaluate_media_policy
from .roboflow_service import (
    _get_client,
    check_image,
    run_classification,
    run_detection,
    summarize_inference_error,
)
from .video_service import process_video


class MediaPolicyTests(SimpleTestCase):
    def test_explicit_classification_blocks_image(self):
        result = evaluate_frame_policy({
            "classification": {"top": "Explicit Content", "confidence": 0.9},
            "detections": [],
        })

        self.assertTrue(result["blocked"])
        self.assertIn("cannot be posted", result["block_reason"])

    def test_explicit_detection_blocks_image(self):
        result = evaluate_frame_policy({
            "classification": {"top": "safe", "confidence": 0.99},
            "detections": [
                {"class": "explicit content", "confidence": 0.9},
            ],
        })

        self.assertTrue(result["blocked"])

    def test_sexual_content_is_18_plus_and_nudity_is_20_plus(self):
        expected_ages = {
            "sexual content": (18, "This content is restricted to viewers aged 18 and older."),
            "partial nudity": (20, "This content is restricted to viewers aged 20 and older."),
        }
        for label, (min_age, warning) in expected_ages.items():
            with self.subTest(label=label):
                result = evaluate_frame_policy({
                    "classification": {"top": label, "confidence": 0.9},
                    "detections": [],
                })

                self.assertFalse(result["blocked"])
                self.assertEqual(result["min_age"], min_age)
                self.assertEqual(result["warning"], warning)

    def test_weapons_fire_and_hard_drugs_are_restricted_to_18_plus(self):
        for label in (
            "Automatic-Rifle", "cigarette", "drugs", "fire", "gun",
            "heavy-weapon", "knife", "Shotgun", "SMG", "Sniper", "Sword",
            "weapon",
        ):
            with self.subTest(label=label):
                result = evaluate_frame_policy({
                    "classification": {"top": "safe", "confidence": 0.99},
                    "detections": [{"class": label, "confidence": 0.9}],
                })

                self.assertFalse(result["blocked"])
                self.assertEqual(result["min_age"], 18)

    def test_exact_roboflow_classifier_labels_have_expected_policy(self):
        expected = {
            "EXPLICIT": (True, 0),
            "HENTAI": (True, 0),
            "NUDITY": (False, 20),
            "SAFE": (False, 0),
        }
        for label, (blocked, min_age) in expected.items():
            with self.subTest(label=label):
                result = evaluate_frame_policy({
                    "classification": {"top": label, "confidence": 0.95},
                    "detections": [],
                })

                self.assertEqual(result["blocked"], blocked)
                self.assertEqual(result["min_age"], min_age)

    def test_game_and_no_weapon_labels_are_not_age_restricted(self):
        for label in (
            "game_weapon",
            "No-weapon",
            "fortnite skin detector - v2 2023-11-02 12:21pm",
        ):
            with self.subTest(label=label):
                result = evaluate_frame_policy({
                    "classification": {"top": "safe", "confidence": 0.99},
                    "detections": [{"class": label, "confidence": 0.95}],
                })

                self.assertFalse(result["blocked"])
                self.assertEqual(result["min_age"], 0)

    def test_low_confidence_age_restricted_class_is_allowed_without_gate(self):
        result = evaluate_frame_policy({
            "classification": {"top": "safe", "confidence": 0.99},
            "detections": [{"class": "firearm", "confidence": 0.4}],
        })

        self.assertFalse(result["blocked"])
        self.assertEqual(result["min_age"], 0)

    @patch("ai_moderation.roboflow_service.run_detection")
    @patch("ai_moderation.roboflow_service.run_classification")
    def test_roboflow_object_labels_are_flagged_for_video_sampling(
        self, run_classification_mock, run_detection_mock
    ):
        run_classification_mock.return_value = {"top": "SAFE", "confidence": 0.99}

        for label in (
            "Automatic-Rifle", "cigarette", "drugs", "heavy-weapon", "Shotgun",
            "SMG", "Sniper", "smoke",
        ):
            with self.subTest(label=label):
                run_detection_mock.return_value = {
                    "predictions": [{"class": label, "confidence": 0.95}],
                }

                result = check_image("test.jpg")

                self.assertFalse(result["safe"])
                self.assertEqual(evaluate_frame_policy(result)["min_age"], 18)

    def test_video_policy_bypasses_image_model_results(self):
        result = evaluate_media_policy(
            {
                "flagged_frames": [
                    {
                        "time": 0,
                        "flags": ["person", "explicit"],
                        "classification": {
                            "top": "explicit",
                            "confidence": 0.9,
                        },
                        "detections": [],
                    }
                ],
                "frames_checked": 1,
            },
            is_video=True,
        )

        self.assertTrue(result["allowed"])
        self.assertEqual(result["min_age"], 0)
        self.assertFalse(result["moderation_data"]["image_model_applied"])

    def test_video_age_restricts_frames_with_drug_detections(self):
        result = evaluate_media_policy(
            {
                "flagged_frames": [
                    {
                        "time": 0,
                        "flags": ["cocaine"],
                        "classification": {"top": "safe", "confidence": 0.99},
                        "detections": [{"class": "cocaine", "confidence": 0.9}],
                    }
                ],
                "frames_checked": 1,
            },
            is_video=True,
        )

        self.assertTrue(result["allowed"])
        self.assertEqual(result["min_age"], 0)

    @patch("ai_moderation.media_moderation.check_image")
    def test_inference_error_does_not_allow_image(self, check_image):
        check_image.return_value = {
            "detection": {"predictions": []},
            "classification": {"error": "model unavailable"},
        }
        uploaded = SimpleUploadedFile("test.jpg", b"image bytes")

        with self.assertRaises(MediaModerationUnavailable):
            moderate_uploaded_media(uploaded, "image")

    @patch("ai_moderation.video_service.check_image")
    @patch("ai_moderation.video_service.cv2.VideoCapture")
    @patch("ai_moderation.video_service.os.path.getsize", return_value=1)
    @patch("ai_moderation.video_service.os.path.exists", return_value=True)
    def test_safe_video_objects_are_not_reported_as_unsafe(
        self, exists, getsize, video_capture, check_image
    ):
        capture = MagicMock()
        capture.get.return_value = 1
        capture.read.side_effect = [(True, object()), (False, None)]
        video_capture.return_value = capture
        check_image.return_value = {
            "safe": True,
            "flags": ["person"],
            "detections": [{"class": "person", "confidence": 0.9}],
            "nsfw": False,
            "classification": {"top": "safe", "confidence": 0.99},
        }

        result = process_video("test.mp4")

        self.assertTrue(result["safe"])
        self.assertEqual(result["flagged_frames"], [])


class VideoFactCheckFallbackTests(SimpleTestCase):
    @patch.dict(os.environ, {"GEMINI_API_KEY": "test-key", "GROQ_API_KEY": ""}, clear=False)
    @patch("ai_moderation.views._call_gemini_api")
    def test_video_verification_uses_gemini_when_key_is_configured(self, gemini):
        gemini.return_value = ("**[TRUE]**\nVerified", "gemini/gemini-2.5-flash")

        verdict, model_used = call_litellm_with_fallback(
            "Fact-check system instruction",
            "Attached video claim",
            claim="The claim",
            media_bytes=b"video bytes",
            mime_type="video/mp4",
            mode="verify",
        )

        self.assertEqual(verdict, "**[TRUE]**\nVerified")
        self.assertEqual(model_used, "gemini/gemini-2.5-flash")
        gemini.assert_called_once()

    @patch("ai_moderation.views._extract_video_frames", return_value=[b"jpeg frame"])
    @patch("ai_moderation.views.requests.post")
    def test_video_gemini_falls_through_to_next_model_after_404(self, post, extract_frames):
        not_found = MagicMock(status_code=404)
        success = MagicMock(status_code=200)
        success.json.return_value = {
            "candidates": [{"content": {"parts": [{"text": "**[TRUE]**\nVerified"}]}}]
        }
        post.side_effect = [not_found, success]

        verdict, model_used = _call_gemini_api(
            "test-key",
            "Inspect the video frames",
            "Check this claim",
            media_bytes=b"video bytes",
            mime_type="video/mp4",
        )

        self.assertEqual(verdict, "**[TRUE]**\nVerified")
        self.assertEqual(post.call_count, 2)
        self.assertEqual(model_used, "gemini/gemini-2.5-flash-lite")
        first_request = post.call_args_list[0]
        self.assertNotIn("test-key", first_request.args[0])
        self.assertEqual(first_request.kwargs["headers"]["x-goog-api-key"], "test-key")

    @patch("ai_moderation.views._extract_video_frames", return_value=[])
    @patch("ai_moderation.views.requests.post")
    def test_video_without_readable_frames_is_not_sent_as_text_only(self, post, extract_frames):
        result = _call_gemini_api(
            "test-key",
            "Inspect the video frames",
            "Check this claim",
            media_bytes=b"video bytes",
            mime_type="video/mp4",
        )

        self.assertEqual(result, (None, None))
        post.assert_not_called()

    @patch.dict(os.environ, {"GEMINI_API_KEY": "", "GOOGLE_API_KEY": "", "GROQ_API_KEY": ""}, clear=False)
    def test_video_verification_never_uses_text_synthesis_as_visual_evidence(self):
        verdict, model_used = call_litellm_with_fallback(
            "Fact-check system instruction",
            "Attached video claim",
            claim="The claim",
            sources=[],
            media_bytes=b"video bytes",
            mime_type="video/mp4",
            mode="verify",
        )

        self.assertTrue(verdict.startswith("**[UNVERIFIED]**"))
        self.assertIn("could not be inspected", verdict)
        self.assertEqual(model_used, "lxapp-video-unverified")


class RoboflowWorkflowTests(SimpleTestCase):
    def test_client_uses_local_inference_server(self):
        with (
            patch.dict(
                os.environ,
                {
                    "ROBOFLOW_API_URL": "http://localhost:9001",
                    "ROBOFLOW_API_KEY": "test-key",
                },
            ),
            patch("ai_moderation.roboflow_service._client", None),
            patch("ai_moderation.roboflow_service.InferenceHTTPClient") as client_class,
        ):
            client = MagicMock()
            client_class.return_value.configure.return_value = client

            result = _get_client()

        self.assertIs(result, client)
        client_class.assert_called_once_with(
            api_url="http://localhost:9001",
            api_key="test-key",
        )

    @patch.dict(
        os.environ,
        {
            "ROBOFLOW_WORKSPACE": "rhythm-qsc7r",
            "ROBOFLOW_DETECTION_WORKFLOW_ID": "lxapp-safety-object-detection",
        },
    )
    @patch("ai_moderation.roboflow_service._get_client")
    def test_detection_uses_configured_workflow_and_normalizes_output(
        self, get_client
    ):
        client = MagicMock()
        client.run_workflow.return_value = [
            {
                "predictions": [
                    {
                        "x": 10,
                        "y": 10,
                        "width": 4,
                        "height": 4,
                        "class": "weapon",
                        "confidence": 0.9,
                    }
                ]
            }
        ]
        get_client.return_value = client

        result = run_detection("test.jpg")

        self.assertEqual(result["predictions"][0]["class"], "weapon")
        client.run_workflow.assert_called_once_with(
            workspace_name="rhythm-qsc7r",
            workflow_id="lxapp-safety-object-detection",
            images={"image": "test.jpg"},
            use_cache=True,
        )

    @patch.dict(
        os.environ,
        {
            "ROBOFLOW_WORKSPACE": "rhythm-qsc7r",
            "ROBOFLOW_CLASSIFICATION_WORKFLOW_ID": "nfsw-vdv1n",
        },
    )
    @patch("ai_moderation.roboflow_service._get_client")
    def test_classification_normalizes_workflow_label_output(self, get_client):
        client = MagicMock()
        client.run_workflow.return_value = [
            {
                "predictions": {
                    "class": "explicit",
                    "confidence": 0.9,
                }
            }
        ]
        get_client.return_value = client

        result = run_classification("test.jpg")

        self.assertEqual(result, {"top": "explicit", "confidence": 0.9})

    def test_roboflow_credit_failure_is_explained(self):
        message = summarize_inference_error(
            "402 Client Error: Payment Required; workspace cannot spend credits."
        )

        self.assertIn("credits", message)

    @patch.dict(os.environ, {"ROBOFLOW_API_URL": "http://localhost:9001"})
    def test_local_server_connection_failure_is_actionable(self):
        message = summarize_inference_error(
            "HTTPConnectionPool: Max retries exceeded with connection refused"
        )

        self.assertIn("local Roboflow Inference Server", message)
        self.assertIn("inference server start", message)
