"use client";

import React, { useState, useRef } from "react";
import { postForm } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  XIcon,
  ImageIcon,
  VideoIcon,
  SparklesIcon,
  AlertCircleIcon,
  ReelsIcon,
} from "@/components/icons/Icons";

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPostCreated?: () => void;
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  onClose,
  onPostCreated,
}) => {
  const { user } = useAuth();
  const [caption, setCaption] = useState("");
  const [postType, setPostType] = useState<"post" | "reel">("post");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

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
      setImageFile(null);
      setImagePreview(null);
      setPostType("reel");
    } else {
      setVideoPreview(null);
    }
  };

  const removeMedia = () => {
    setImageFile(null);
    setImagePreview(null);
    setVideoFile(null);
    setVideoPreview(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !imageFile && !videoFile) {
      setError("Please write something or upload media to share.");
      return;
    }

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
        onClose();
        if (onPostCreated) onPostCreated();
      } else {
        setError(res.error || "Failed to create post. Please try again.");
      }
    } catch {
      setError("An unexpected network error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg glass-panel rounded-3xl border border-white/10 shadow-2xl p-6 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-white">Create New Post</span>
            <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPostType("post")}
                className={`px-3 py-1 rounded-lg font-semibold transition ${
                  postType === "post" ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                Standard Post
              </button>
              <button
                type="button"
                onClick={() => setPostType("reel")}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg font-semibold transition ${
                  postType === "reel" ? "bg-gradient-to-r from-purple-500 to-indigo-500 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <ReelsIcon className="w-3.5 h-3.5" />
                <span>Reel</span>
              </button>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm">
              {user?.profile_picture ? (
                <img src={user.profile_picture} alt={user.username} className="w-full h-full object-cover" />
              ) : (
                user?.username.slice(0, 2).toUpperCase()
              )}
            </div>

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                postType === "reel"
                  ? "Describe your Reel and add hashtags... #viral #reels"
                  : "What's happening? Share updates, thoughts, or questions with hashtags..."
              }
              rows={4}
              className="w-full bg-transparent text-slate-100 placeholder:text-slate-500 resize-none outline-none text-base"
              autoFocus
            />
          </div>
          <p className="text-xs text-slate-400">
            Match reader interests with #ai, #comedy, #gaming, #music, #news, #art, #fitness,
            #crypto, #science, #lifestyle, #movies, or #food.
          </p>

          {/* Media Preview */}
          {imagePreview && (
            <div className="relative rounded-2xl overflow-hidden border border-white/10 max-h-64 bg-slate-900 flex items-center justify-center">
              <img src={imagePreview} alt="Preview" className="w-full h-auto max-h-64 object-contain" />
              <button
                type="button"
                onClick={removeMedia}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {videoPreview && (
            <div className="relative rounded-2xl overflow-hidden border border-white/10 max-h-64 bg-slate-900 flex items-center justify-center">
              <video src={videoPreview} controls className="w-full max-h-64 object-contain" />
              <button
                type="button"
                onClick={removeMedia}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-500/10 p-2.5 text-xs text-red-400"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* Footer toolbar */}
          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <div className="flex items-center gap-2">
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
                className="p-2 rounded-xl text-cyan-400 hover:bg-cyan-500/10 transition"
                title="Add photo"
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
                className="p-2 rounded-xl text-purple-400 hover:bg-purple-500/10 transition"
                title="Add video / Reel"
              >
                <VideoIcon className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setCaption((prev) => prev + " #FactCheck ")}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg transition"
              >
                <SparklesIcon className="w-3.5 h-3.5 text-cyan-400" />
                <span>#FactCheck</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || (!caption.trim() && !imageFile && !videoFile)}
              className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-md transition"
            >
              {loading
                ? imageFile || videoFile
                  ? "Checking safety..."
                  : "Posting..."
                : postType === "reel"
                  ? "Post Reel"
                  : "Post"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
