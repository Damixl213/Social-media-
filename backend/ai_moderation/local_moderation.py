"""Run NSFW image classification locally without hosted inference credits."""

import logging
from threading import Lock
from typing import Any, Union

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError

from .policy import NSFW_BLOCK_CONFIDENCE

logger = logging.getLogger(__name__)

MODEL_ID = "Falconsai/nsfw_image_detection"
MODEL_REVISION = "96cb0d0342c7afb80cab76ecc58b265fa44da256"
_classifier: Any | None = None
_classifier_load_error: Exception | None = None
_classifier_lock = Lock()

_MODEL_ERROR_MESSAGE = (
    "The local content moderation model could not be loaded or run. On first use, "
    "the backend needs internet access to download the model (about 350 MB); after "
    "it is cached, image checks run locally. Check internet access, disk space, and "
    "available memory, then restart the backend."
)


def _load_classifier() -> Any:
    from transformers import pipeline

    return pipeline(
        "image-classification",
        model=MODEL_ID,
        revision=MODEL_REVISION,
        device=-1,
    )


def _to_pil_image(image: Union[str, np.ndarray]) -> Image.Image:
    if isinstance(image, str):
        try:
            with Image.open(image) as source:
                return source.convert("RGB")
        except (OSError, UnidentifiedImageError) as error:
            raise ValueError("The uploaded image could not be decoded.") from error

    if not isinstance(image, np.ndarray) or image.size == 0:
        raise ValueError("The image supplied for moderation is empty or invalid.")
    if image.dtype != np.uint8:
        raise ValueError("The image supplied for moderation has an unsupported format.")

    if image.ndim == 2:
        return Image.fromarray(image).convert("RGB")
    if image.ndim == 3 and image.shape[2] == 3:
        return Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
    if image.ndim == 3 and image.shape[2] == 4:
        return Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGRA2RGB))

    raise ValueError("The image supplied for moderation has an unsupported format.")


def _error_result(error: Exception, log_error: bool = True) -> dict:
    if log_error:
        logger.warning("Local NSFW inference failed: %s", error)
    return {
        "safe": False,
        "flags": [],
        "detections": [],
        "nsfw": False,
        "detection": {"predictions": []},
        "classification": {"error": str(error)},
    }


def summarize_inference_error(error: object) -> str:
    return _MODEL_ERROR_MESSAGE


def check_image(image: Union[str, np.ndarray]) -> dict:
    """Classify an image path or OpenCV frame with the local NSFW model."""
    global _classifier, _classifier_load_error
    pil_image = _to_pil_image(image)

    try:
        with _classifier_lock:
            if _classifier_load_error is not None:
                raise RuntimeError("Local model initialization previously failed.") from (
                    _classifier_load_error
                )
            if _classifier is None:
                try:
                    _classifier = _load_classifier()
                except Exception as error:
                    _classifier_load_error = error
                    raise
            predictions = _classifier(pil_image, top_k=None)
    except Exception as error:
        return _error_result(error, log_error=error is _classifier_load_error)

    if (
        isinstance(predictions, list)
        and len(predictions) == 1
        and isinstance(predictions[0], list)
    ):
        predictions = predictions[0]
    if not isinstance(predictions, list) or not predictions:
        return _error_result(RuntimeError("The local model returned no class scores."))

    scores: dict[str, float] = {}
    try:
        for prediction in predictions:
            if not isinstance(prediction, dict):
                raise ValueError("The local model returned an invalid class score.")
            label = str(prediction.get("label", "")).strip().lower()
            score = float(prediction.get("score"))
            if label not in {"normal", "nsfw"} or not 0 <= score <= 1:
                raise ValueError("The local model returned an unsupported class score.")
            if label in scores:
                raise ValueError("The local model returned a duplicate class score.")
            scores[label] = score
    except (TypeError, ValueError) as error:
        return _error_result(error)

    if not {"normal", "nsfw"}.issubset(scores):
        return _error_result(RuntimeError("The local model did not return both classes."))

    top_label = max(scores, key=scores.get)
    confidence = scores[top_label]
    is_nsfw = top_label == "nsfw" and confidence >= NSFW_BLOCK_CONFIDENCE

    return {
        "safe": not is_nsfw,
        "flags": [top_label] if confidence >= 0.35 else [],
        "detections": [],
        "nsfw": is_nsfw,
        "detection": {"predictions": []},
        "classification": {
            "top": top_label,
            "confidence": confidence,
            "predictions": scores,
        },
    }
