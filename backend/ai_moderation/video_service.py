"""
Video Moderation & Analysis Service
-----------------------------------
Samples video frames at a configurable rate, runs Roboflow workflows
in parallel using a ThreadPoolExecutor, and returns structured moderation
results with timestamped flagged frames.
"""

import os
import cv2
import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from .roboflow_service import check_image, summarize_inference_error

logger = logging.getLogger(__name__)

# ==============================================================================
# TUNABLE VIDEO MODERATION CONSTANTS
# ==============================================================================
SAMPLE_RATE = 1          # Sample 1 frame per second (1 frame every N seconds = 1 / SAMPLE_RATE)
MAX_FRAMES = 60          # Maximum frames to inspect (capped at 60 frames)
MIN_FLAGGED_FRAMES = 1   # Minimum flagged frames to mark the video as unsafe
NUM_WORKERS = 4          # Number of concurrent ThreadPoolExecutor workers
MAX_VIDEO_SIZE_MB = 100  # Max allowable video upload size in Megabytes


def process_video(video_path: str) -> dict:
    """
    Analyzes a video file by sampling frames and running check_image on each frame.

    Args:
        video_path: Absolute or relative path to the local video file.

    Returns:
        dict: {
            "safe": bool,
            "flags": list[str],
            "flagged_frames": [
                {
                    "time": float,
                    "flags": list[str],
                    "detections": list[dict],
                    "nsfw": bool
                }, ...
            ],
            "frames_checked": int
        }

    Raises:
        ValueError: If the video cannot be opened, decoded, or contains no readable frames.
    """
    if not os.path.exists(video_path):
        raise ValueError(f"Video file does not exist at path: {video_path}")

    # Check file size
    file_size_mb = os.path.getsize(video_path) / (1024 * 1024)
    if file_size_mb > MAX_VIDEO_SIZE_MB:
        raise ValueError(
            f"Video file too large ({file_size_mb:.1f} MB). "
            f"Maximum allowable size is {MAX_VIDEO_SIZE_MB} MB."
        )

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(
            "Unable to open or read video file. "
            "The file may be corrupt or encoded in an unsupported format."
        )

    sampled_frames = []

    try:
        fps = cap.get(cv2.CAP_PROP_FPS)
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        if not fps or fps <= 0:
            fps = 30.0

        if total_frames > 0:
            duration_sec = total_frames / fps
        else:
            duration_sec = 0.0

        # Calculate timestamps to sample (1 frame every (1 / SAMPLE_RATE) seconds)
        step_seconds = 1.0 / max(1, SAMPLE_RATE)
        timestamps = []
        current_time = 0.0

        # If duration is known, generate timestamps up to duration_sec
        if duration_sec > 0:
            while current_time <= duration_sec and len(timestamps) < MAX_FRAMES:
                timestamps.append(round(current_time, 2))
                current_time += step_seconds
        else:
            # Fallback if duration is unknown: try up to MAX_FRAMES seconds
            for s in range(MAX_FRAMES):
                timestamps.append(float(s))

        if not timestamps:
            timestamps = [0.0]

        # Extract frames at each timestamp
        for t in timestamps:
            frame_idx = int(t * fps)
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
            ret, frame = cap.read()
            if ret and frame is not None:
                sampled_frames.append((t, frame))
            elif len(sampled_frames) == 0 and t == 0.0:
                # If first seek failed, attempt sequential read
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ret_first, frame_first = cap.read()
                if ret_first and frame_first is not None:
                    sampled_frames.append((0.0, frame_first))
                else:
                    break
            else:
                # Reached end of readable frames
                break

    finally:
        cap.release()

    if not sampled_frames:
        raise ValueError(
            "Unable to decode video: could not extract any valid video frames from the file."
        )

    logger.info(f"Sampled {len(sampled_frames)} frames from {video_path} for parallel inspection.")

    # Worker function for checking individual frame
    def _inspect_frame(item):
        timestamp, frame = item
        try:
            res = check_image(frame)
            inference_errors = [
                str(res[model_name]["error"])
                for model_name in ("detection", "classification")
                if isinstance(res.get(model_name), dict)
                and res[model_name].get("error")
            ]
            inference_error = (
                summarize_inference_error("; ".join(inference_errors))
                if inference_errors
                else None
            )
            return {
                "time": timestamp,
                "flags": res.get("flags", []),
                "detections": res.get("detections", []),
                "nsfw": res.get("nsfw", False),
                "safe": res.get("safe", True),
                "classification": res.get("classification", {}),
                "error": inference_error,
            }
        except Exception as e:
            logger.warning(f"Error checking frame at {timestamp}s: {e}")
            return {
                "time": timestamp,
                "flags": [],
                "detections": [],
                "nsfw": False,
                "safe": False,
                "classification": {},
                "error": summarize_inference_error(e),
            }

    # Parallel inference using ThreadPoolExecutor with NUM_WORKERS
    frame_results = []
    with ThreadPoolExecutor(max_workers=NUM_WORKERS) as executor:
        futures = {executor.submit(_inspect_frame, item): item[0] for item in sampled_frames}
        for future in as_completed(futures):
            res = future.result()
            frame_results.append(res)

    # Sort results chronologically
    frame_results.sort(key=lambda r: r["time"])

    inference_errors = [r["error"] for r in frame_results if r["error"]]
    if inference_errors:
        raise RuntimeError(inference_errors[0])

    # Keep detailed results only for frames the classifiers mark sensitive.
    flagged_frames = []
    all_flags = []

    for r in frame_results:
        is_flagged = r["nsfw"] or not r["safe"]
        if is_flagged:
            flagged_frames.append({
                "time": r["time"],
                "flags": r["flags"],
                "detections": r["detections"],
                "nsfw": r["nsfw"],
                "classification": r["classification"],
            })
            for flag in r["flags"]:
                if flag not in all_flags:
                    all_flags.append(flag)

    safe = len(flagged_frames) < MIN_FLAGGED_FRAMES

    return {
        "safe": safe,
        "flags": all_flags,
        "flagged_frames": flagged_frames,
        "frames_checked": len(sampled_frames),
    }
