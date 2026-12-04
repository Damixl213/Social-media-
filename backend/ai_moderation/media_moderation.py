import os
import tempfile

from .policy import evaluate_media_policy
from .roboflow_service import check_image, summarize_inference_error


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".webm", ".mkv"}
MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024
MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024


class MediaModerationUnavailable(Exception):
    pass


def moderate_uploaded_media(uploaded, media_type):
    if media_type == "video":
        return (
            {"safe": True, "media_type": "video"},
            {
                "allowed": True,
                "block_reason": None,
                "min_age": 0,
                "warning": "",
                "moderation_data": {
                    "media_type": "video",
                    "rules": [],
                    "image_model_applied": False,
                },
            },
        )

    extensions = IMAGE_EXTENSIONS if media_type == "image" else VIDEO_EXTENSIONS
    max_size = MAX_IMAGE_SIZE_BYTES if media_type == "image" else MAX_VIDEO_SIZE_BYTES
    extension = os.path.splitext(uploaded.name or "")[1].lower()

    if extension not in extensions:
        raise ValueError(f"Unsupported {media_type} file type.")
    if uploaded.size > max_size:
        limit_mb = max_size // (1024 * 1024)
        raise ValueError(f"{media_type.capitalize()} file exceeds the {limit_mb} MB limit.")

    temp_path = None
    try:
        uploaded.seek(0)
        with tempfile.NamedTemporaryFile(delete=False, suffix=extension) as temp_file:
            temp_path = temp_file.name
            for chunk in uploaded.chunks():
                temp_file.write(chunk)

        if media_type == "image":
            analysis = check_image(temp_path)
            inference_errors = [
                str(analysis[model_name]["error"])
                for model_name in ("detection", "classification")
                if isinstance(analysis.get(model_name), dict)
                and analysis[model_name].get("error")
            ]
            if inference_errors:
                raise MediaModerationUnavailable(
                    summarize_inference_error("; ".join(inference_errors))
                )
        else:
            analysis = {"safe": True, "media_type": "video"}

        policy = evaluate_media_policy(analysis, is_video=media_type == "video")
        return analysis, policy
    finally:
        uploaded.seek(0)
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)
