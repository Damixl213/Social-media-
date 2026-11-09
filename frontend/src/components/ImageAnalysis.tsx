"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import { SparklesIcon, AlertCircleIcon } from "@/components/icons/Icons";

export interface DetectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
  class: string;
  confidence: number;
}

export interface DetectionResult {
  predictions?: DetectionBox[];
  image?: {
    width?: number;
    height?: number;
  };
  [key: string]: any;
}

export interface ClassificationResult {
  top?: string;
  confidence?: number;
  predictions?:
    | Record<string, { confidence: number }>
    | Array<{ class: string; confidence: number }>;
  predicted_classes?: string[];
  [key: string]: any;
}

export interface FlaggedFrame {
  time: number;
  flags: string[];
  detections: DetectionBox[];
  nsfw: boolean;
}

export interface AnalyzeApiResponse {
  media_type?: "image" | "video";
  // Image properties
  detection?: DetectionResult | null;
  classification?: ClassificationResult | null;
  // Video & common properties
  safe?: boolean;
  flags?: string[];
  flagged_frames?: FlaggedFrame[];
  frames_checked?: number;
  // Errors
  errors?: Record<string, string>;
  error?: string;
}

const BOX_COLORS = [
  "#10B981", // Emerald
  "#3B82F6", // Blue
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#8B5CF6", // Purple
  "#06B6D4", // Cyan
  "#EF4444", // Red
  "#14B8A6", // Teal
];

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${ms}`;
}

export default function ImageAnalysis() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState<AnalyzeApiResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedFrame, setSelectedFrame] = useState<FlaggedFrame | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);

  // Clean up object URL when component unmounts or file changes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    onSelectFile(selected);
  };

  const onSelectFile = (selected: File) => {
    const isVid =
      selected.type.startsWith("video/") ||
      /\.(mp4|mov|avi|webm|mkv)$/i.test(selected.name);
    const isImg =
      selected.type.startsWith("image/") ||
      /\.(jpg|jpeg|png|webp|gif)$/i.test(selected.name);

    if (!isVid && !isImg) {
      setErrorMessage(
        "Please select a supported image (JPEG, PNG, WEBP, GIF) or video (MP4, MOV, AVI, WEBM, MKV)."
      );
      return;
    }

    const maxSize = isVid ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
    if (selected.size > maxSize) {
      setErrorMessage(
        `File exceeds the ${isVid ? "100 MB" : "10 MB"} size limit.`
      );
      return;
    }

    setErrorMessage(null);
    setResults(null);
    setSelectedFrame(null);
    setFile(selected);
    setIsVideo(isVid);

    const objectUrl = URL.createObjectURL(selected);
    setPreviewUrl(objectUrl);

    if (!isVid) {
      const img = new Image();
      img.src = objectUrl;
      img.onload = () => {
        imageElementRef.current = img;
        renderImageCanvas(img, null);
      };
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onSelectFile(e.dataTransfer.files[0]);
    }
  };

  // Submit media to POST /api/analyze/
  const handleAnalyze = async () => {
    if (!file) return;

    setAnalyzing(true);
    setErrorMessage(null);
    setSelectedFrame(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("image", file);
    formData.append("video", file);

    try {
      const res = await api.postForm<AnalyzeApiResponse>("/api/analyze/", formData);

      if (res.ok && res.data) {
        setResults(res.data);

        // Check for Roboflow API configuration notices
        if (res.data.errors && Object.keys(res.data.errors).length > 0) {
          const firstErrKey = Object.keys(res.data.errors)[0];
          const errDetail = res.data.errors[firstErrKey];
          if (
            errDetail.includes("ROBOFLOW_API_KEY") ||
            errDetail.includes("dummy") ||
            errDetail.includes("Unauthorized") ||
            errDetail.includes("401") ||
            errDetail.includes("403")
          ) {
            setErrorMessage(
              `Roboflow Notice: ${errDetail}. (Ensure your real ROBOFLOW_API_KEY is placed in backend/.env)`
            );
          }
        }

        if (!isVideo && imageElementRef.current) {
          renderImageCanvas(imageElementRef.current, res.data.detection);
        } else if (isVideo && res.data.flagged_frames && res.data.flagged_frames.length > 0) {
          // Select and draw first flagged frame by default
          handleSelectTimestamp(res.data.flagged_frames[0]);
        }
      } else {
        const errorText =
          res.error ||
          res.data?.error ||
          "Failed to analyze file. Please ensure the backend is running.";
        setErrorMessage(errorText);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "An unexpected error occurred during analysis.");
    } finally {
      setAnalyzing(false);
    }
  };

  // Draw image and bounding boxes onto canvas (for image uploads)
  const renderImageCanvas = (
    img: HTMLImageElement,
    detection: DetectionResult | null | undefined
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;

    // Draw base image
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const predictions = detection?.predictions || [];
    if (!Array.isArray(predictions) || predictions.length === 0) return;

    drawBoundingBoxes(ctx, canvas.width, canvas.height, predictions);
  };

  // Helper to draw detection boxes given a list of predictions
  const drawBoundingBoxes = (
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    predictions: DetectionBox[]
  ) => {
    predictions.forEach((pred, index) => {
      const color = BOX_COLORS[index % BOX_COLORS.length];

      // Convert center (x, y) to top-left (startX, startY)
      let startX = pred.x - pred.width / 2;
      let startY = pred.y - pred.height / 2;
      let boxW = pred.width;
      let boxH = pred.height;

      // Fallback in case coordinates are already top-left
      if (startX < 0 && pred.x >= 0) {
        startX = Math.max(0, pred.x);
      }
      if (startY < 0 && pred.y >= 0) {
        startY = Math.max(0, pred.y);
      }

      // Draw box outline and fill
      ctx.lineWidth = Math.max(2, Math.round(canvasW / 320));
      ctx.strokeStyle = color;
      ctx.fillStyle = `${color}25`;
      ctx.fillRect(startX, startY, boxW, boxH);
      ctx.strokeRect(startX, startY, boxW, boxH);

      // Label
      const confPercent = (pred.confidence * 100).toFixed(1);
      const labelText = `${pred.class} ${confPercent}%`;

      const fontSize = Math.max(12, Math.round(canvasW / 45));
      ctx.font = `bold ${fontSize}px sans-serif`;
      const textMetrics = ctx.measureText(labelText);
      const padding = 6;
      const labelWidth = textMetrics.width + padding * 2;
      const labelHeight = fontSize + padding * 1.5;

      let labelX = startX;
      let labelY = startY - labelHeight;
      if (labelY < 0) {
        labelY = startY;
      }

      ctx.fillStyle = color;
      ctx.fillRect(labelX, labelY, labelWidth, labelHeight);

      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, labelX + padding, labelY + labelHeight / 2);
    });
  };

  // Video: Render bounding boxes over the current video frame on canvas
  const drawBoxesOnVideo = useCallback((detections: DetectionBox[]) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = video.videoWidth || video.clientWidth || 640;
    const h = video.videoHeight || video.clientHeight || 360;

    canvas.width = w;
    canvas.height = h;

    ctx.clearRect(0, 0, w, h);
    drawBoundingBoxes(ctx, w, h, detections);
  }, []);

  // When a user clicks a flagged timestamp
  const handleSelectTimestamp = (frame: FlaggedFrame) => {
    setSelectedFrame(frame);

    const video = videoRef.current;
    if (video) {
      video.currentTime = frame.time;
      video.pause();

      // Listen for seeked to re-render bounding boxes accurately on the target frame
      const onSeeked = () => {
        drawBoxesOnVideo(frame.detections || []);
        video.removeEventListener("seeked", onSeeked);
      };
      video.addEventListener("seeked", onSeeked);

      // Also trigger immediate draw
      drawBoxesOnVideo(frame.detections || []);
    }
  };

  // Helper to extract top classification label and confidence (for images)
  const getTopClassification = (): { label: string; confidence: number } | null => {
    const cls = results?.classification;
    if (!cls) return null;

    if (cls.top && typeof cls.confidence === "number") {
      return { label: cls.top, confidence: cls.confidence };
    }

    if (Array.isArray(cls.predicted_classes) && cls.predicted_classes.length > 0) {
      const topClass = cls.predicted_classes[0];
      let conf = 1.0;
      if (
        cls.predictions &&
        !Array.isArray(cls.predictions) &&
        typeof cls.predictions === "object"
      ) {
        const dict = cls.predictions as Record<string, { confidence: number }>;
        conf = dict[topClass]?.confidence ?? 1.0;
      }
      return { label: topClass, confidence: conf };
    }

    if (Array.isArray(cls.predictions) && cls.predictions.length > 0) {
      const first = cls.predictions[0];
      return { label: first.class, confidence: first.confidence };
    }

    if (
      cls.predictions &&
      !Array.isArray(cls.predictions) &&
      typeof cls.predictions === "object"
    ) {
      const entries = Object.entries(cls.predictions as Record<string, { confidence: number }>);
      if (entries.length > 0) {
        entries.sort((a, b) => (b[1]?.confidence || 0) - (a[1]?.confidence || 0));
        return { label: entries[0][0], confidence: entries[0][1]?.confidence || 0 };
      }
    }

    return null;
  };

  const topClassification = getTopClassification();
  const detectionCount = results?.detection?.predictions?.length || 0;
  const isVideoResult = results?.media_type === "video" || !!results?.flagged_frames;

  return (
    <div className="w-full max-w-4xl mx-auto p-4 md:p-6 bg-surface border border-border rounded-3xl shadow-sm font-body">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-accent/15 border border-accent/20 flex items-center justify-center text-accent">
            <SparklesIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-heading font-bold text-lg text-text">
              Roboflow Vision &amp; Video Analyzer
            </h2>
            <p className="text-xs text-text-muted">
              Dual-model inference &amp; parallel video moderation (1 frame/sec)
            </p>
          </div>
        </div>

        {file && (
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setPreviewUrl(null);
              setIsVideo(false);
              setResults(null);
              setErrorMessage(null);
              setSelectedFrame(null);
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            className="text-xs text-text-muted hover:text-like transition-colors cursor-pointer"
          >
            Clear media
          </button>
        )}
      </div>

      {/* Error / Notice banner */}
      {errorMessage && (
        <div className="mt-4 p-3 bg-like/10 border border-like/30 rounded-2xl flex items-start gap-2.5">
          <AlertCircleIcon className="w-5 h-5 text-like shrink-0 mt-0.5" />
          <p className="text-xs text-text leading-relaxed font-medium">
            {errorMessage}
          </p>
        </div>
      )}

      {/* Upload Dropzone */}
      {!previewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="mt-6 border-2 border-dashed border-border hover:border-accent hover:bg-surface-hover/50 rounded-3xl p-8 md:p-12 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 group"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,.mp4,.mov,.avi,.webm,.mkv"
            className="hidden"
          />
          <div className="w-14 h-14 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent group-hover:scale-110 transition-transform">
            <SparklesIcon className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text">
              Click to upload or drag &amp; drop an image or video
            </p>
            <p className="text-xs text-text-muted mt-1">
              Images (JPEG, PNG, WEBP, GIF up to 10 MB) · Videos (MP4, MOV, AVI, WEBM, MKV up to 100 MB)
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {/* Media Player / Canvas Preview */}
          <div className="relative rounded-2xl overflow-hidden border border-border bg-surface-container flex items-center justify-center min-h-[300px] max-h-[600px]">
            {isVideo ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <video
                  ref={videoRef}
                  src={previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[600px] object-contain block"
                  onPlay={() => {
                    // Clear canvas boxes while playing video
                    const canvas = canvasRef.current;
                    if (canvas) {
                      const ctx = canvas.getContext("2d");
                      ctx?.clearRect(0, 0, canvas.width, canvas.height);
                    }
                  }}
                />
                {/* Overlay canvas for video bounding boxes */}
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none object-contain"
                />
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="w-full h-auto max-h-[600px] object-contain block"
              />
            )}
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 bg-surface-container hover:bg-surface-hover text-text font-semibold text-xs rounded-xl border border-border transition-colors cursor-pointer min-h-[44px]"
            >
              Choose different file
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,.mp4,.mov,.avi,.webm,.mkv"
              className="hidden"
            />

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="px-6 py-2.5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-colors cursor-pointer min-h-[44px]"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>
                {analyzing
                  ? isVideo
                    ? "Sampling & Analyzing Video..."
                    : "Running Models..."
                  : isVideo
                  ? "Analyze Video Frames"
                  : "Run Roboflow Models"}
              </span>
            </button>
          </div>

          {/* Video Analysis Progress Bar */}
          {analyzing && isVideo && (
            <div className="p-4 rounded-2xl bg-surface-container border border-border flex flex-col gap-2 animate-pulse">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-text">
                  Processing video frames (1 fps, 4 parallel workers)...
                </span>
                <span className="text-text-muted">In progress</span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div className="h-full bg-accent rounded-full animate-indeterminate" />
              </div>
            </div>
          )}

          {/* Results: Video Moderation */}
          {results && isVideoResult && (
            <div className="flex flex-col gap-4 mt-2">
              {/* Overall Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-center justify-between gap-4 ${
                  results.safe
                    ? "bg-verified/10 border-verified/30 text-verified"
                    : "bg-warning/15 border-warning/40 text-warning"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg ${
                      results.safe ? "bg-verified/20" : "bg-warning/20"
                    }`}
                  >
                    {results.safe ? "✓" : "⚠️"}
                  </div>
                  <div>
                    <h3 className="font-heading font-extrabold text-base text-text">
                      {results.safe
                        ? "Video Safe (No Flagged Violations)"
                        : "Flagged Content Detected in Video"}
                    </h3>
                    <p className="text-xs text-text-muted mt-0.5">
                      Inspected {results.frames_checked ?? 0} frames · Found{" "}
                      {results.flagged_frames?.length ?? 0} flagged timestamps
                    </p>
                  </div>
                </div>

                {results.flags && results.flags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 justify-end">
                    {results.flags.map((flag, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-surface border border-border text-xs font-semibold text-text"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Flagged Timestamps Section */}
              <div className="p-4 rounded-2xl bg-surface-container border border-border flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-heading font-bold text-sm text-text">
                    Flagged Timestamps ({results.flagged_frames?.length ?? 0})
                  </h4>
                  <span className="text-xs text-text-muted">
                    Click a timestamp to seek video and inspect detection boxes
                  </span>
                </div>

                {results.flagged_frames && results.flagged_frames.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                    {results.flagged_frames.map((frame, idx) => {
                      const isSelected = selectedFrame?.time === frame.time;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectTimestamp(frame)}
                          className={`p-3 rounded-xl border text-left transition-all duration-150 flex flex-col gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-accent/15 border-accent shadow-sm"
                              : "bg-surface hover:bg-surface-hover border-border"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-xs text-accent">
                              ⏱ {formatTimestamp(frame.time)}
                            </span>
                            {frame.nsfw && (
                              <span className="px-1.5 py-0.5 rounded bg-like/20 text-like text-[10px] font-bold">
                                NSFW
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-text-muted flex-wrap">
                            <span>
                              {frame.detections?.length ?? 0}{" "}
                              {frame.detections?.length === 1 ? "box" : "boxes"}
                            </span>
                            {frame.flags && frame.flags.length > 0 && (
                              <span className="truncate text-text font-medium">
                                · {frame.flags.slice(0, 2).join(", ")}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted py-2">
                    No frames were flagged during analysis. The entire video passed inspection!
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Results: Image Analysis */}
          {results && !isVideoResult && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
              {/* Classification Card */}
              <div className="p-4 rounded-2xl bg-surface-container border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Classification
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-bold">
                    Model 2
                  </span>
                </div>

                {topClassification ? (
                  <div className="mt-2 flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="font-heading font-extrabold text-lg text-text">
                        {topClassification.label}
                      </span>
                      <span className="font-mono text-sm font-bold text-verified">
                        {(topClassification.confidence * 100).toFixed(1)}%
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className="h-full bg-verified rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(0, topClassification.confidence * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-text-muted mt-2">
                    {results.errors?.classification
                      ? `Error: ${results.errors.classification}`
                      : "No classification prediction returned."}
                  </p>
                )}
              </div>

              {/* Object Detection Card */}
              <div className="p-4 rounded-2xl bg-surface-container border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Object Detection
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-bold">
                    Model 1
                  </span>
                </div>

                <div className="mt-2">
                  <div className="flex items-baseline justify-between">
                    <span className="font-heading font-extrabold text-lg text-text">
                      {detectionCount} {detectionCount === 1 ? "Object" : "Objects"} Found
                    </span>
                  </div>

                  {detectionCount > 0 ? (
                    <div className="flex flex-wrap gap-1.5 mt-3 max-h-32 overflow-y-auto">
                      {results.detection?.predictions?.map((pred, i) => {
                        const color = BOX_COLORS[i % BOX_COLORS.length];
                        return (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border"
                            style={{
                              backgroundColor: `${color}15`,
                              borderColor: `${color}40`,
                              color: color,
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span>{pred.class}</span>
                            <span className="opacity-75 font-mono text-[10px]">
                              {(pred.confidence * 100).toFixed(0)}%
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted mt-2">
                      {results.errors?.detection
                        ? `Error: ${results.errors.detection}`
                        : "No bounding boxes detected in this image."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
