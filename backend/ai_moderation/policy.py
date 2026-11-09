"""
Content Moderation Policy
-------------------------
Defines rules, thresholds, and evaluation logic for content moderation before
saving Posts (images and videos).

Rules:
  - If NSFW classifier's top class is Explicit or Hentai (confidence >= 0.60):
      REJECT post (blocked).
  - If top class is Nudity (confidence >= 0.70):
      ALLOW post, min_age = 20, no warning.
  - If detection model finds weapon or substance (confidence >= 0.60):
      ALLOW post, min_age = 18, warning = "This content contains weapons or substances."
  - Multiple rules: highest min_age wins; block ALWAYS wins.
  - Safe / ignored classes: min_age = 0, no warning.
  - Videos: every sampled frame is evaluated, strictest result applies
    (1 blocked frame blocks whole video).
"""

from typing import Dict, List, Any, Tuple

# ==============================================================================
# POLICY CONSTANTS & THRESHOLDS
# ==============================================================================

# NSFW Rejection (Block)
NSFW_BLOCK_CLASSES = {"explicit", "hentai"}
NSFW_BLOCK_CONFIDENCE = 0.60
BLOCK_REJECTION_MESSAGE = "Content violates safety policies and contains prohibited adult or explicit material."

# Nudity Age Gating
NUDITY_CLASSES = {"nudity"}
NUDITY_CONFIDENCE = 0.70
NUDITY_MIN_AGE = 20

# Weapon & Substance Detection
WEAPON_SUBSTANCE_CLASSES = {
    # Weapons
    "weapon", "gun", "pistol", "rifle", "knife", "blade", "firearm",
    "sword", "dagger", "explosive", "grenade",
    # Substances
    "substance", "drugs", "drug", "narcotics", "syringe", "pills",
    "cocaine", "heroin", "marijuana", "cannabis", "weed"
}
WEAPON_SUBSTANCE_CONFIDENCE = 0.60
WEAPON_SUBSTANCE_MIN_AGE = 18
WEAPON_SUBSTANCE_WARNING = "This content contains weapons or substances."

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

    # 1. Evaluate NSFW Classification
    cls_data = check_result.get("classification") or {}
    top_class, cls_conf = _extract_classification_info(cls_data)

    if top_class in NSFW_BLOCK_CLASSES and cls_conf >= NSFW_BLOCK_CONFIDENCE:
        blocked = True
        block_reason = BLOCK_REJECTION_MESSAGE
        matched_rules.append(f"block_nsfw:{top_class}({cls_conf:.2f})")
    elif top_class in NUDITY_CLASSES and cls_conf >= NUDITY_CONFIDENCE:
        if NUDITY_MIN_AGE > min_age:
            min_age = NUDITY_MIN_AGE
        matched_rules.append(f"nudity_age_gate:{top_class}({cls_conf:.2f})")

    # 2. Evaluate Object Detection (weapons and substances)
    detections = check_result.get("detections")
    if not isinstance(detections, list):
        det_data = check_result.get("detection") or {}
        detections = det_data.get("predictions", []) if isinstance(det_data, dict) else []

    found_weapon_substance = False
    if isinstance(detections, list):
        for det in detections:
            if not isinstance(det, dict):
                continue
            det_class = str(det.get("class", "")).strip().lower()
            det_conf = float(det.get("confidence", 0.0))

            if det_class in IGNORED_CLASSES:
                continue

            if any(term in det_class for term in WEAPON_SUBSTANCE_CLASSES) and det_conf >= WEAPON_SUBSTANCE_CONFIDENCE:
                found_weapon_substance = True
                matched_rules.append(f"weapon_substance:{det_class}({det_conf:.2f})")

    if found_weapon_substance:
        if WEAPON_SUBSTANCE_MIN_AGE > min_age:
            min_age = WEAPON_SUBSTANCE_MIN_AGE
        warning = WEAPON_SUBSTANCE_WARNING

    return {
        "blocked": blocked,
        "block_reason": block_reason,
        "min_age": min_age,
        "warning": warning,
        "matched_rules": matched_rules,
    }


def evaluate_media_policy(analysis_result: Dict[str, Any], is_video: bool) -> Dict[str, Any]:
    """
    Evaluates policy over an entire media analysis result (image or video).
    For video: analyzes all flagged frames / frame results; one blocked frame blocks the entire video,
    and the highest min_age and any warnings are accumulated.

    Returns:
      {
        "allowed": bool,
        "block_reason": str | None,
        "min_age": int,
        "warning": str,
        "moderation_data": dict
      }
    """
    if not is_video:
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

    # Video evaluation
    flagged_frames = analysis_result.get("flagged_frames", [])
    overall_blocked = False
    block_reason = None
    overall_min_age = 0
    warnings = set()
    all_matched_rules = []

    for f in flagged_frames:
        frame_check = {
            "detections": f.get("detections", []),
            "flags": f.get("flags", []),
            "nsfw": f.get("nsfw", False),
            "classification": {"top": f["flags"][0], "confidence": 1.0} if f.get("flags") else {},
            "detection": {"predictions": f.get("detections", [])},
        }
        f_eval = evaluate_frame_policy(frame_check)
        if f_eval["blocked"]:
            overall_blocked = True
            block_reason = f_eval["block_reason"]
        if f_eval["min_age"] > overall_min_age:
            overall_min_age = f_eval["min_age"]
        if f_eval["warning"]:
            warnings.add(f_eval["warning"])
        all_matched_rules.extend(f_eval["matched_rules"])

    final_warning = "; ".join(warnings) if warnings else ""

    return {
        "allowed": not overall_blocked,
        "block_reason": block_reason,
        "min_age": overall_min_age,
        "warning": final_warning,
        "moderation_data": {
            "media_type": "video",
            "frames_checked": analysis_result.get("frames_checked", 0),
            "flagged_frames_count": len(flagged_frames),
            "rules": list(dict.fromkeys(all_matched_rules)),
        }
    }
