"""
Content Moderation Policy
-------------------------
Defines rules, thresholds, and evaluation logic for image-only content
moderation before saving Posts. Videos intentionally bypass this image model.
"""

import re
from typing import Dict, List, Any, Tuple

# ==============================================================================
# POLICY CONSTANTS & THRESHOLDS
# ==============================================================================

# Explicit-content rejection
NSFW_BLOCK_CLASSES = {
    "explicit", "explicit_content", "hentai", "nsfw", "nsfw_content", "porn",
    "pornography", "pornographic", "pornographic_content",
}
NSFW_BLOCK_CONFIDENCE = 0.60
BLOCK_REJECTION_MESSAGE = "This type of content cannot be posted."

# Sexual-content age gating
NUDITY_CLASSES = {"nudity", "nude", "naked", "partial_nudity"}
NUDITY_CONFIDENCE = 0.70
SEXUAL_CONTENT_CLASSES = {
    "sexual", "sexual_content", "sexualized", "erotic", "sexy", "adult",
    "adult_content",
}
AGE_RESTRICTED_MIN_AGE = 18
AGE_RESTRICTED_WARNING = "This content is restricted to viewers aged 18 and older."
NUDITY_MIN_AGE = 20
NUDITY_AGE_RESTRICTED_WARNING = "This content is restricted to viewers aged 20 and older."

# Weapons, fire, and substances are allowed but age-restricted.
WEAPON_SUBSTANCE_CLASSES = {
    "weapon", "gun", "pistol", "rifle", "automatic_rifle", "shotgun", "smg",
    "sniper", "knife", "blade", "firearm", "sword", "dagger", "explosive",
    "grenade", "bomb", "ammunition", "ammo", "fire", "flame", "smoke",
    "smoking", "cigarette", "arson", "molotov",
    "substance", "drugs", "drug", "narcotics", "syringe", "pills", "pill",
    "cocaine", "heroin", "marijuana", "cannabis", "weed", "meth",
    "methamphetamine", "fentanyl", "opioid", "ecstasy", "mdma", "crack",
}
WEAPON_SUBSTANCE_CONFIDENCE = 0.60

# Classes that are explicitly ignored and safe
IGNORED_CLASSES = {
    "safe", "no-weapon", "no_weapon", "hand", "person", "phone",
    "game_weapon", "game-weapon", "toy_gun", "water_gun"
}


def _extract_classification_info(classification: Dict[str, Any]) -> Tuple[str, float]:
    """
    Extracts (top_class_lower, confidence) from Roboflow classification result.
    """
    if not isinstance(classification, dict):
        return "", 0.0

    top = classification.get("top")
    if top:
        top_name = str(top).strip().lower()
        conf = float(classification.get("confidence", 1.0))
        return top_name, conf

    pred_classes = classification.get("predicted_classes")
    if isinstance(pred_classes, list) and len(pred_classes) > 0:
        top_name = str(pred_classes[0]).strip().lower()
        preds = classification.get("predictions")
        conf = 1.0
        if isinstance(preds, dict) and top_name in preds:
            conf = float(preds[top_name].get("confidence", 1.0))
        return top_name, conf

    predictions = classification.get("predictions")
    if isinstance(predictions, list) and len(predictions) > 0:
        first = predictions[0]
        if isinstance(first, dict):
            return str(first.get("class", "")).strip().lower(), float(first.get("confidence", 1.0))

    if isinstance(predictions, dict) and len(predictions) > 0:
        sorted_preds = sorted(
            predictions.items(),
            key=lambda x: x[1].get("confidence", 0.0) if isinstance(x[1], dict) else 0.0,
            reverse=True
        )
        top_name = str(sorted_preds[0][0]).strip().lower()
        conf = float(sorted_preds[0][1].get("confidence", 1.0)) if isinstance(sorted_preds[0][1], dict) else 1.0
        return top_name, conf

    return "", 0.0


def _normalize_class_name(class_name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", class_name.strip().lower()).strip("_")


def _contains_class_term(class_name: str, terms: set[str]) -> bool:
    return any(term in class_name for term in terms)


def evaluate_frame_policy(check_result: Dict[str, Any]) -> Dict[str, Any]:
    """
    Evaluates policy on a single check_image output dict:
      {
        "safe": bool,
        "flags": list,
        "detections": list,
        "nsfw": bool,
        "detection": dict,
        "classification": dict,
      }

    Returns:
      {
        "blocked": bool,
        "block_reason": str | None,
        "min_age": int,
        "warning": str | None,
        "matched_rules": list[str]
      }
    """
    blocked = False
    block_reason = None
    min_age = 0
    warning = None
    matched_rules = []

    age_restricted = False

    # 1. Evaluate explicit and age-restricted classifications
    cls_data = check_result.get("classification") or {}
    top_class, cls_conf = _extract_classification_info(cls_data)
    top_class = _normalize_class_name(top_class)

    if _contains_class_term(top_class, NSFW_BLOCK_CLASSES) and cls_conf >= NSFW_BLOCK_CONFIDENCE:
        blocked = True
        block_reason = BLOCK_REJECTION_MESSAGE
        matched_rules.append(f"block_explicit:{top_class}({cls_conf:.2f})")
    elif _contains_class_term(top_class, NUDITY_CLASSES) and cls_conf >= NUDITY_CONFIDENCE:
        age_restricted = True
        min_age = max(min_age, NUDITY_MIN_AGE)
        matched_rules.append(f"nudity_age_gate:{top_class}({cls_conf:.2f})")
    elif (
        _contains_class_term(top_class, SEXUAL_CONTENT_CLASSES)
        and cls_conf >= WEAPON_SUBSTANCE_CONFIDENCE
    ):
        age_restricted = True
        min_age = max(min_age, AGE_RESTRICTED_MIN_AGE)
        matched_rules.append(f"sexual_content_age_gate:{top_class}({cls_conf:.2f})")
    elif (
        any(term in top_class for term in WEAPON_SUBSTANCE_CLASSES)
        and cls_conf >= WEAPON_SUBSTANCE_CONFIDENCE
    ):
        age_restricted = True
        min_age = max(min_age, AGE_RESTRICTED_MIN_AGE)
        matched_rules.append(f"weapon_substance_age_gate:{top_class}({cls_conf:.2f})")

    # 2. Evaluate object detections
    detections = check_result.get("detections")
    if not isinstance(detections, list):
        det_data = check_result.get("detection") or {}
        detections = det_data.get("predictions", []) if isinstance(det_data, dict) else []

    if isinstance(detections, list):
        for det in detections:
            if not isinstance(det, dict):
                continue
            det_class = _normalize_class_name(str(det.get("class", "")))
            det_conf = float(det.get("confidence", 0.0))

            if (
                det_class in IGNORED_CLASSES
                or det_class.startswith("fortnite_skin_detector")
            ):
                continue

            if _contains_class_term(det_class, NSFW_BLOCK_CLASSES) and det_conf >= NSFW_BLOCK_CONFIDENCE:
                blocked = True
                block_reason = BLOCK_REJECTION_MESSAGE
                matched_rules.append(f"block_explicit:{det_class}({det_conf:.2f})")
            elif _contains_class_term(det_class, NUDITY_CLASSES) and det_conf >= NUDITY_CONFIDENCE:
                age_restricted = True
                min_age = max(min_age, NUDITY_MIN_AGE)
                matched_rules.append(f"nudity_age_gate:{det_class}({det_conf:.2f})")
            elif (
                _contains_class_term(det_class, SEXUAL_CONTENT_CLASSES)
                and det_conf >= WEAPON_SUBSTANCE_CONFIDENCE
            ):
                age_restricted = True
                min_age = max(min_age, AGE_RESTRICTED_MIN_AGE)
                matched_rules.append(f"sexual_content_age_gate:{det_class}({det_conf:.2f})")

            if any(term in det_class for term in WEAPON_SUBSTANCE_CLASSES) and det_conf >= WEAPON_SUBSTANCE_CONFIDENCE:
                age_restricted = True
                min_age = max(min_age, AGE_RESTRICTED_MIN_AGE)
                matched_rules.append(f"weapon_substance_age_gate:{det_class}({det_conf:.2f})")

    if age_restricted:
        warning = (
            NUDITY_AGE_RESTRICTED_WARNING
            if min_age >= NUDITY_MIN_AGE
            else AGE_RESTRICTED_WARNING
        )

    return {
        "blocked": blocked,
        "block_reason": block_reason,
        "min_age": min_age,
        "warning": warning,
        "matched_rules": matched_rules,
    }


def evaluate_media_policy(analysis_result: Dict[str, Any], is_video: bool) -> Dict[str, Any]:
    """
    Evaluates policy for image results. Videos bypass the image-only model.

    Returns:
      {
        "allowed": bool,
        "block_reason": str | None,
        "min_age": int,
        "warning": str,
        "moderation_data": dict
      }
    """
    if is_video:
        return {
            "allowed": True,
            "block_reason": None,
            "min_age": 0,
            "warning": "",
            "moderation_data": {
                "media_type": "video",
                "rules": [],
                "image_model_applied": False,
            },
        }
    frame_eval = evaluate_frame_policy(analysis_result)
    return {
        "allowed": not frame_eval["blocked"],
        "block_reason": frame_eval["block_reason"],
        "min_age": frame_eval["min_age"],
        "warning": frame_eval["warning"] or "",
        "moderation_data": {
            "media_type": "image",
            "rules": frame_eval["matched_rules"],
            "raw": {
                "flags": analysis_result.get("flags", []),
                "safe": analysis_result.get("safe", True),
            }
        }
    }
