"use client";

import React, { useState, useRef } from "react";
import { postForm } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ImageIcon,
  VideoIcon,
  SparklesIcon,
  AlertCircleIcon,
  XIcon,
  ReelsIcon,
} from "@/components/icons/Icons";

interface CreatePostProps {
  onCreated?: () => void;
}

export default function CreatePost({ onCreated }: CreatePostProps) {
  const { user, isLoggedIn } = useAuth();
  const [caption, setCaption] = useState("");
  const [postType, setPostType] = useState<"post" | "reel">("post");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  if (!isLoggedIn) return null;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    if (file) {
      setImagePreview(URL.createObjectURL(file));
      setVideoFile(null);
      setVideoPreview(null);
    } else {
      setImagePreview(null);
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setVideoFile(file);
    if (file) {
      setVideoPreview(URL.createObjectURL(file));
      setPostType("reel");
      setImageFile(null);
      setImagePreview(null);
    } else {
      setVideoPreview(null);
      setPostType("post");
    }
  };

  const removeMedia = () => {
    setImageFile(null);
    setVideoFile(null);
    setImagePreview(null);
    setVideoPreview(null);
    setPostType("post");
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !imageFile && !videoFile) return;

    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("caption", caption.trim());
      formData.append("post_type", postType);
      if (imageFile) formData.append("image", imageFile);
      if (videoFile) formData.append("video", videoFile);

      const res = await postForm("/posts/create/", formData, true);

      if (res.ok) {
        setCaption("");
        removeMedia();
        setIsFocused(false);
        if (onCreated) onCreated();
      } else {
        setError(res.error || "Failed to post. Please try again.");
      }
    } catch {
      setError("Network error while creating post.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 border-b border-border bg-surface transition-colors duration-150 font-body">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-accent/15 border border-border shrink-0 overflow-hidden flex items-center justify-center font-bold text-accent text-sm">
            {user?.profile_picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.profile_picture} alt={user.username} className="w-full h-full object-cover" />
            ) : (
              user?.username.slice(0, 2).toUpperCase()
            )}
          </div>

          <div className="flex-1 flex flex-col gap-2">
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              onFocus={() => setIsFocused(true)}
              placeholder="What's emerging in your research? Share claim or #FactCheck..."
              rows={isFocused || caption || imagePreview || videoPreview ? 3 : 2}
              className="w-full bg-transparent text-text placeholder:text-text-muted resize-none outline-none text-[16px] transition-colors"
            />
            <p className="text-[11px] text-text-muted">
              Match reader interests with #ai, #comedy, #gaming, #music, #news, #art, #fitness,
              #crypto, #science, #lifestyle, #movies, or #food.
            </p>

            {/* Media Preview */}
            {imagePreview && (
              <div className="relative rounded-2xl overflow-hidden border border-border max-h-72 bg-bg flex items-center justify-center mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imagePreview} alt="Preview" className="w-full h-auto max-h-72 object-contain" />
                <button
                  type="button"
                  onClick={removeMedia}
                  aria-label="Remove image"
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-bg/80 text-text hover:bg-bg transition-colors"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {videoPreview && (
              <div className="relative rounded-2xl overflow-hidden border border-border max-h-72 bg-bg flex items-center justify-center mb-2">
                <video src={videoPreview} controls className="w-full max-h-72 object-contain" />
                <button
                  type="button"
                  onClick={removeMedia}
                  aria-label="Remove video"
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-bg/80 text-text hover:bg-bg transition-colors"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-like/10 p-2 text-xs font-medium text-like"
              >
                <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between pl-13 pt-2 border-t border-border/60">
          <div className="flex items-center gap-1">
            <input
              type="file"
              ref={imageInputRef}
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="p-2 rounded-xl text-accent hover:bg-accent/10 transition-colors cursor-pointer"
              title="Add image"
            >
              <ImageIcon className="w-5 h-5" />
            </button>

            <input
              type="file"
              ref={videoInputRef}
              accept="video/*"
              onChange={handleVideoChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="p-2 rounded-xl text-accent hover:bg-accent/10 transition-colors cursor-pointer"
              title="Add video / Reel"
            >
              <VideoIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCaption((prev) => prev + " #FactCheck ")}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-surface-hover hover:bg-accent/15 text-text-muted hover:text-accent rounded-lg transition-colors ml-1 cursor-pointer"
            >
              <SparklesIcon className="w-3.5 h-3.5 text-accent" />
              <span>#FactCheck</span>
            </button>

            {videoPreview && (
              <span className="text-[11px] px-2 py-0.5 font-bold uppercase bg-accent/10 text-accent rounded-full border border-accent/20 flex items-center gap-1">
                <ReelsIcon className="w-3 h-3" /> Reel Mode
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || (!caption.trim() && !imageFile && !videoFile)}
            className="px-5 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-accent font-body font-medium text-sm rounded-xl shadow-xs transition-colors active:scale-95 cursor-pointer min-h-[44px]"
          >
            {loading
              ? imageFile || videoFile
                ? "Checking safety..."
                : "Posting..."
              : "Post"}
          </button>
        </div>
      </form>
    </div>
  );
}