from io import BytesIO
import os
import tempfile
import uuid

import cv2
from django.core.files.base import ContentFile
from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError


def _video_first_frame(uploaded) -> Image.Image:
    suffix = os.path.splitext(uploaded.name or "")[1] or ".mp4"
    temp_path = None
    capture = None
    try:
        uploaded.seek(0)
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
            temp_path = temp_file.name
            for chunk in uploaded.chunks():
                temp_file.write(chunk)

        capture = cv2.VideoCapture(temp_path)
        if not capture.isOpened():
            raise ValueError("The uploaded video could not be decoded.")
        success, frame = capture.read()
        if not success or frame is None:
            raise ValueError("The uploaded video has no readable preview frame.")

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        return Image.fromarray(rgb_frame)
    finally:
        if capture is not None:
            capture.release()
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)
        uploaded.seek(0)


def create_restricted_preview(uploaded, media_type: str) -> ContentFile:
    if media_type not in {"image", "video"}:
        raise ValueError("Unsupported media type for an age-restricted preview.")

    try:
        uploaded.seek(0)
        if media_type == "image":
            with Image.open(uploaded) as source:
                preview = ImageOps.exif_transpose(source).convert("RGB")
        else:
            preview = _video_first_frame(uploaded)

        preview.thumbnail((640, 640))
        preview = preview.filter(ImageFilter.GaussianBlur(radius=32))

        output = BytesIO()
        preview.save(output, format="JPEG", quality=60)
        return ContentFile(output.getvalue(), name=f"{uuid.uuid4().hex}.jpg")
    except (OSError, ValueError, UnidentifiedImageError, cv2.error) as error:
        raise ValueError(
            "A blurred preview could not be created for this media. Please try another file."
        ) from error
    finally:
        uploaded.seek(0)
