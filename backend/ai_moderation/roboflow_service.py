"""Run the configured Roboflow media-safety workflows."""

import os
import logging
from typing import Any, Iterator, Union
import numpy as np
from inference_sdk import InferenceConfiguration, InferenceHTTPClient

logger = logging.getLogger(__name__)

# Lazy-initialised singleton client (created on first call)
_client: InferenceHTTPClient | None = None

WORKSPACE_ENV = "ROBOFLOW_WORKSPACE"
DETECTION_WORKFLOW_ENV = "ROBOFLOW_DETECTION_WORKFLOW_ID"
CLASSIFICATION_WORKFLOW_ENV = "ROBOFLOW_CLASSIFICATION_WORKFLOW_ID"
API_URL_ENV = "ROBOFLOW_API_URL"
DEFAULT_LOCAL_API_URL = "http://localhost:9001"


def _get_workflow_settings(workflow_env: str) -> tuple[str, str]:
    workspace = os.environ.get(WORKSPACE_ENV, "").strip()
    workflow_id = os.environ.get(workflow_env, "").strip()
    if not workspace:
        raise RuntimeError(
            f"{WORKSPACE_ENV} is not set. Add the Roboflow workspace to backend/.env "
            "and restart the server."
        )
    if not workflow_id:
        raise RuntimeError(
            f"{workflow_env} is not set. Add the deployed workflow ID to backend/.env "
            "and restart the server."
        )
    return workspace, workflow_id


def _get_client() -> InferenceHTTPClient:
    """Return (and cache) an InferenceHTTPClient configured from env vars."""
    global _client
    if _client is None:
        api_key = os.environ.get("ROBOFLOW_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError(
                "ROBOFLOW_API_KEY is not set. "
                "Add it to backend/.env and restart the server."
            )
        api_url = (
            os.environ.get(API_URL_ENV, DEFAULT_LOCAL_API_URL).strip().rstrip("/")
            or DEFAULT_LOCAL_API_URL
        )
        _client = InferenceHTTPClient(
            api_url=api_url,
            api_key=api_key,
        ).configure(
            InferenceConfiguration(api_key_transport="header")
        )
    return _client


def _walk_dicts(value: Any) -> Iterator[dict]:
    if isinstance(value, dict):
        yield value
        for nested in value.values():
            yield from _walk_dicts(nested)
    elif isinstance(value, list):
        for nested in value:
            yield from _walk_dicts(nested)


def _extract_detection_result(result: Any) -> dict:
    for payload in _walk_dicts(result):
        predictions = payload.get("predictions")
        if isinstance(predictions, list) and (
            not predictions
            or any(
                isinstance(item, dict)
                and ("class" in item or "label" in item)
                for item in predictions
            )
        ):
            return {"predictions": predictions}
    raise RuntimeError("The detection workflow returned no prediction output.")


def _extract_classification_result(result: Any) -> dict:
    for payload in _walk_dicts(result):
        if isinstance(payload.get("top"), str) and payload["top"].strip():
            return payload
        predicted_classes = payload.get("predicted_classes")
        if isinstance(predicted_classes, list) and predicted_classes:
            return payload

        for label_key in ("class", "label", "predicted_class"):
            label = payload.get(label_key)
            if isinstance(label, str) and label.strip():
                return {
                    "top": label,
                    "confidence": payload.get("confidence", 1.0),
                }

        predictions = payload.get("predictions")
        if isinstance(predictions, dict) and predictions:
            if any(key in predictions for key in ("class", "label", "predicted_class")):
                for label_key in ("class", "label", "predicted_class"):
                    label = predictions.get(label_key)
                    if isinstance(label, str) and label.strip():
                        return {
                            "top": label,
                            "confidence": predictions.get("confidence", 1.0),
                        }
            if all(
                isinstance(value, (int, float))
                or isinstance(value, dict) and "confidence" in value
                for value in predictions.values()
            ):
                return {"predictions": predictions}

        if isinstance(predictions, list):
            classified = [
                item for item in predictions
                if isinstance(item, dict)
                and isinstance(item.get("class", item.get("label")), str)
            ]
            if classified:
                return {"predictions": classified}

    raise RuntimeError("The classification workflow returned no class output.")


def summarize_inference_error(error: object) -> str:
    message = str(error).lower()
    api_url = (
        os.environ.get(API_URL_ENV, DEFAULT_LOCAL_API_URL).strip().lower()
    )
    if (
        api_url.startswith(("http://localhost", "http://127.0.0.1"))
        and any(
            detail in message
            for detail in (
                "connection refused",
                "failed to establish a new connection",
                "max retries exceeded",
                "connection error",
                "could not connect",
            )
        )
    ):
        return (
            "The local Roboflow Inference Server is not running at "
            f"{api_url}. Start it with `inference server start`, then retry."
        )
    if "402" in message or "payment required" in message or "cannot currently spend credits" in message:
        return (
            "Roboflow serverless inference is blocked because this workspace has no "
            "available credits. Enable billing or raise its credit limit."
        )
    if "401" in message or "unauthorized" in message or "api key" in message:
        return "Roboflow rejected the API key or the key lacks workspace access."
    if "403" in message or "forbidden" in message:
        return "Roboflow denied access to the configured workspace or workflow."
    if "404" in message or "not found" in message or "invalid workflow" in message:
        return "The configured Roboflow workspace or workflow ID was not found."
    if "not set" in message:
        return "Roboflow workspace, workflow IDs, or API key are missing from backend/.env."
    return "Roboflow inference failed. Check workflow configuration and network access."


def run_detection(image: Union[str, np.ndarray]) -> dict:
    """Run the object-detection workflow on a path or numpy frame."""
    client = _get_client()
    workspace, workflow_id = _get_workflow_settings(DETECTION_WORKFLOW_ENV)
    result = client.run_workflow(
        workspace_name=workspace,
        workflow_id=workflow_id,
        images={"image": image},
        use_cache=True,
    )
    return _extract_detection_result(result)


def run_classification(image: Union[str, np.ndarray]) -> dict:
    """Run the NSFW classification workflow on a path or numpy frame."""
    client = _get_client()
    workspace, workflow_id = _get_workflow_settings(CLASSIFICATION_WORKFLOW_ENV)
    result = client.run_workflow(
        workspace_name=workspace,
        workflow_id=workflow_id,
        images={"image": image},
        use_cache=True,
    )
    return _extract_classification_result(result)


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
    nsfw_terms = {
        "nsfw", "nude", "nudity", "porn", "pornography", "pornographic",
        "explicit", "sexual", "sexy", "adult", "erotic", "unsafe",
        "inappropriate", "hentai",
    }
    violence_terms = {
        "weapon", "weapons", "gun", "guns", "pistol", "pistols", "rifle",
        "rifles", "automatic", "shotgun", "smg", "sniper", "knife", "knives",
        "blade", "blades", "firearm", "firearms", "sword", "swords", "dagger",
        "daggers", "explosive", "explosives", "grenade", "grenades", "bomb",
        "bombs", "ammunition", "ammo", "fire", "fires", "flame", "flames",
        "smoke", "smoking", "cigarette", "cigarettes", "arson", "molotov", "substance",
        "substances", "drug", "drugs", "narcotic", "narcotics", "syringe",
        "syringes", "pill", "pills", "cocaine", "heroin", "marijuana",
        "cannabis", "weed", "meth", "methamphetamine", "fentanyl", "opioid",
        "opioids", "ecstasy", "mdma", "crack",
    }

    def contains_label_term(label: str, terms: set[str]) -> bool:
        words = set(label.lower().replace("-", " ").replace("_", " ").split())
        if words & {"not", "no", "non", "without"}:
            return False
        return bool(words & terms)

    is_nsfw = any(contains_label_term(flag, nsfw_terms) for flag in unique_flags)
    is_sensitive = is_nsfw or any(
        contains_label_term(flag, violence_terms) for flag in unique_flags
    )
    inference_failed = any(
        isinstance(result, dict) and result.get("error")
        for result in (detection_result, classification_result)
    )

    safe = not is_sensitive and not inference_failed

    return {
        "safe": safe,
        "flags": unique_flags,
        "detections": detections,
        "nsfw": is_nsfw,
        "detection": detection_result,
        "classification": classification_result,
    }
