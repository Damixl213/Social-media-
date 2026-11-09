"""
Roboflow Inference Service
--------------------------
Wraps the inference-sdk InferenceHTTPClient to call two hosted Roboflow models:
  • Object Detection  – [DETECTION_MODEL_ID]
  • Classification    – [CLASSIFICATION_MODEL_ID]

The ROBOFLOW_API_KEY is read from the environment (backend/.env).
Supports both local file paths and numpy ndarray image frames.
"""

import os
import logging
from typing import Union
import numpy as np
from inference_sdk import InferenceHTTPClient

logger = logging.getLogger(__name__)

# Lazy-initialised singleton client (created on first call)
_client: InferenceHTTPClient | None = None

DETECTION_MODEL_ID = "[DETECTION_MODEL_ID]"
CLASSIFICATION_MODEL_ID = "[CLASSIFICATION_MODEL_ID]"


def _get_client() -> InferenceHTTPClient:
    """Return (and cache) an InferenceHTTPClient configured from env vars."""
    global _client
    if _client is None:
        api_key = os.environ.get("ROBOFLOW_API_KEY", "")
        if not api_key:
            raise RuntimeError(
                "ROBOFLOW_API_KEY is not set. "
                "Add it to backend/.env and restart the server."
            )
        _client = InferenceHTTPClient(
            api_url="https://serverless.roboflow.com",
            api_key=api_key,
        )
    return _client


def run_detection(image: Union[str, np.ndarray]) -> dict:
    """
    Run the object-detection model on a local file path or numpy frame.

    Returns the raw Roboflow response dict which typically contains:
      {"predictions": [{"x", "y", "width", "height", "class", "confidence"}, ...]}
    """
    client = _get_client()
    result = client.infer(image, model_id=DETECTION_MODEL_ID)
    return result


def run_classification(image: Union[str, np.ndarray]) -> dict:
    """
    Run the classification model on a local file path or numpy frame.

    Returns the raw Roboflow response dict which typically contains:
      {"predicted_classes": [...], "predictions": {"class_name": {"confidence": float}}}
      or  {"top": "class_name", "confidence": float, ...}
    """
    client = _get_client()
    result = client.infer(image, model_id=CLASSIFICATION_MODEL_ID)
    return result


def check_image(image: Union[str, np.ndarray]) -> dict:
    """
    Accepts either a file path (str) or a numpy frame (np.ndarray).
    Runs both detection and classification models, extracts bounding boxes,
    flags, and NSFW indicators, and returns a unified dictionary:
      {
        "safe": bool,
        "flags": list[str],
        "detections": list[dict],
        "nsfw": bool,
        "detection": dict,
        "classification": dict,
      }
    """
    detection_result = None
    classification_result = None

    try:
        detection_result = run_detection(image)
    except Exception as det_err:
        logger.warning(f"Detection inference error: {det_err}")
        detection_result = {"error": str(det_err), "predictions": []}

    try:
        classification_result = run_classification(image)
    except Exception as cls_err:
        logger.warning(f"Classification inference error: {cls_err}")
        classification_result = {"error": str(cls_err), "predictions": {}}

    # 1. Parse detection bounding boxes
    raw_predictions = []
    if isinstance(detection_result, dict):
        raw_predictions = detection_result.get("predictions", [])
    elif isinstance(detection_result, list):
        raw_predictions = detection_result

    detections = []
    flags = []
    if isinstance(raw_predictions, list):
        for pred in raw_predictions:
            if isinstance(pred, dict):
                cls_name = str(pred.get("class", pred.get("label", ""))).strip()
                conf = float(pred.get("confidence", 0.0))
                detections.append({
                    "x": pred.get("x", 0),
                    "y": pred.get("y", 0),
                    "width": pred.get("width", 0),
                    "height": pred.get("height", 0),
                    "class": cls_name,
                    "confidence": conf,
                })
                if cls_name and conf >= 0.35:
                    flags.append(cls_name)

    # 2. Parse classification top classes
    if isinstance(classification_result, dict):
        if classification_result.get("top"):
            cls_name = str(classification_result["top"]).strip()
            conf = float(classification_result.get("confidence", 1.0))
            if cls_name and conf >= 0.35:
                flags.append(cls_name)
        elif (
            classification_result.get("predicted_classes")
            and isinstance(classification_result["predicted_classes"], list)
            and len(classification_result["predicted_classes"]) > 0
        ):
            top_cls = str(classification_result["predicted_classes"][0]).strip()
            if top_cls:
                flags.append(top_cls)
        elif (
            classification_result.get("predictions")
            and isinstance(classification_result["predictions"], list)
            and len(classification_result["predictions"]) > 0
        ):
            first_p = classification_result["predictions"][0]
            if isinstance(first_p, dict) and first_p.get("class"):
                flags.append(str(first_p["class"]).strip())

    unique_flags = list(dict.fromkeys(flags))

    # 3. Detect sensitive / NSFW signals
    nsfw_terms = {"nsfw", "nude", "nudity", "porn", "explicit", "sexual", "sexy", "adult"}
    violence_terms = {
        "weapon", "gun", "knife", "blade", "firearm", "violence",
        "blood", "gore", "assault", "toxic", "dangerous"
    }

    is_nsfw = any(
        any(term in f.lower() for term in nsfw_terms)
        for f in unique_flags
    )

    is_sensitive = is_nsfw or any(
        any(term in f.lower() for term in violence_terms)
        for f in unique_flags
    )

    # A frame is deemed safe if no sensitive flags or explicitly flagged content was found
    safe = not is_sensitive

    return {
        "safe": safe,
        "flags": unique_flags,
        "detections": detections,
        "nsfw": is_nsfw,
        "detection": detection_result,
        "classification": classification_result,
    }
