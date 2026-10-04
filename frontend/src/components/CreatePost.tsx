"use client";

import React, { useState, useRef } from "react";
import { postForm } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ImageIcon,
  VideoIcon,
  SparklesIcon,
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
    <div className="p-4 border-b border-white/10 bg-slate-950/40">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm">
            {user?.profile_picture ? (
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
              placeholder="What's happening? Share thoughts or #hashtags..."
              rows={isFocused || caption || imagePreview || videoPreview ? 3 : 2}
              className="w-full bg-transparent text-slate-100 placeholder:text-slate-500 resize-none outline-none text-base transition-all"
            />

            {/* Media Preview */}
            {imagePreview && (
              <div className="relative rounded-2xl overflow-hidden border border-white/10 max-h-72 bg-slate-900 flex items-center justify-center mb-2">
                <img src={imagePreview} alt="Preview" className="w-full h-auto max-h-72 object-contain" />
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
              <div className="relative rounded-2xl overflow-hidden border border-white/10 max-h-72 bg-slate-900 flex items-center justify-center mb-2">
                <video src={videoPreview} controls className="w-full max-h-72 object-contain" />
                <button
                  type="button"
                  onClick={removeMedia}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {error && <p className="text-xs text-red-400 bg-red-500/10 p-2 rounded-xl">{error}</p>}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between pl-13 pt-2 border-t border-white/5">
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
              className="p-2 rounded-xl text-cyan-400 hover:bg-cyan-500/10 transition"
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
              className="p-2 rounded-xl text-purple-400 hover:bg-purple-500/10 transition"
              title="Add video / Reel"
            >
              <VideoIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setCaption((prev) => prev + " #FactCheck ")}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg transition ml-1"
            >
              <SparklesIcon className="w-3.5 h-3.5 text-cyan-400" />
              <span>#FactCheck</span>
            </button>

            {videoPreview && (
              <span className="text-[11px] px-2 py-0.5 font-bold uppercase bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/30 flex items-center gap-1">
                <ReelsIcon className="w-3 h-3" /> Reel Mode
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || (!caption.trim() && !imageFile && !videoFile)}
            className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl shadow-md transition active:scale-95"
          >
            {loading ? "Posting..." : "Post"}
          </button>
        </div>
      </form>
    </div>
  );
}