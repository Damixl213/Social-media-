"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PostType } from "./PostCard";
import {
  HeartIcon,
  ChatBubbleIcon,
  ShareIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
  RepostIcon,
  XIcon,
} from "@/components/icons/Icons";

export default function ReelsFeed() {
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const [reels, setReels] = useState<PostType[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  // Repost undo confirmation state
  const [undoReelTarget, setUndoReelTarget] = useState<PostType | null>(null);
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  useEffect(() => {
    async function loadReels() {
      setLoading(true);
      const res = await api.get<any>("/posts/reels-feed/");
      setLoading(false);
      if (res.ok && res.data) {
        const items = Array.isArray(res.data) ? res.data : res.data.results || [];
        setReels(items);
      }
    }
    loadReels();
  }, []);

  const handleLike = async (idx: number, reel: PostType) => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    const nextLiked = !reel.is_liked;
    const nextCount = (reel.total_likes ?? 0) + (nextLiked ? 1 : -1);

    setReels((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, is_liked: nextLiked, total_likes: Math.max(0, nextCount) } : r))
    );

    await api.post(`/posts/like/${reel.id}/`);
  };

  const handleRepostClick = async (reel: PostType) => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    if (reel.is_reposted) {
      setUndoReelTarget(reel);
      return;
    }

    const res = await api.post(`/posts/repost/${reel.id}/`, {
      caption: `Reposted reel: ${reel.caption.slice(0, 50)}...`,
    });

    if (res.ok) {
      setReels((prev) =>
        prev.map((r) =>
          r.id === reel.id
            ? { ...r, is_reposted: true, total_reposts: (r.total_reposts || 0) + 1 }
            : r
        )
      );
      showToast("Reel reposted to your feed!");
    } else if (res.data?.already_reposted) {
      setUndoReelTarget(reel);
    } else {
      showToast(res.error || "Could not repost.");
    }
  };

  const handleConfirmUndoRepost = async () => {
    if (!undoReelTarget) return;
    const reel = undoReelTarget;
    setUndoReelTarget(null);

    const res = await api.post(`/posts/repost/${reel.id}/`, { action: "undo" });
    if (res.ok) {
      setReels((prev) =>
        prev.map((r) =>
          r.id === reel.id
            ? { ...r, is_reposted: false, total_reposts: Math.max(0, (r.total_reposts || 0) - 1) }
            : r
        )
      );
      showToast("Repost removed from your feed.");
    } else {
      showToast("Failed to remove repost.");
    }
  };

  const handleTogglePlay = (idx: number) => {
    const video = videoRefs.current[idx];
    if (video) {
      if (video.paused) {
        video.play();
        setIsPlaying(true);
      } else {
        video.pause();
        setIsPlaying(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-8 text-center gap-3">
        <h3 className="text-lg font-bold text-white">No Reels found</h3>
        <p className="text-xs text-slate-400 max-w-sm">
          Be the first creator to upload a short-form video Reel!
        </p>
        <Link
          href="/"
          className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 font-bold text-xs rounded-xl text-white shadow-lg"
        >
          Create a Reel
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8 py-4 select-none relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 z-50 px-4 py-2 bg-cyan-500 text-slate-950 font-bold text-xs rounded-2xl shadow-xl animate-fade-in">
          {toastMessage}
        </div>
      )}

      {reels.map((reel, idx) => {
        const videoSrc = resolveMediaUrl(reel.video);
        if (!videoSrc) return null;

        return (
          <div
            key={reel.id}
            className="relative w-full max-w-sm h-[680px] bg-slate-900 rounded-3xl overflow-hidden border border-white/10 shadow-2xl flex items-center justify-center group"
          >
            {/* Video Player */}
            <video
              ref={(el) => {
                videoRefs.current[idx] = el;
              }}
              src={videoSrc}
              loop
              autoPlay={idx === currentIdx}
              muted={isMuted}
              playsInline
              onClick={() => handleTogglePlay(idx)}
              className="w-full h-full object-cover cursor-pointer"
            />

            {/* Mute toggle button */}
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-black/60 backdrop-blur-md text-white hover:bg-black/80 transition z-20"
            >
              {isMuted ? <VolumeXIcon className="w-4 h-4" /> : <Volume2Icon className="w-4 h-4" />}
            </button>

            {/* Right Action Bar */}
            <div className="absolute right-3 bottom-20 flex flex-col items-center gap-4 z-20">
              {/* Like */}
              <button
                onClick={() => handleLike(idx, reel)}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <HeartIcon className={`w-5 h-5 ${reel.is_liked ? "text-rose-500 fill-current" : ""}`} />
                </div>
                <span className="text-[11px] font-bold text-white shadow-sm">
                  {reel.total_likes || 0}
                </span>
              </button>

              {/* Comments */}
              <Link
                href={`/Post/${reel.id}`}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <ChatBubbleIcon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-white shadow-sm">
                  {reel.comments_count || 0}
                </span>
              </Link>

              {/* Repost */}
              <button
                onClick={() => handleRepostClick(reel)}
                className="flex flex-col items-center gap-1 group"
                title={reel.is_reposted ? "You reposted this. Click to undo." : "Repost this reel"}
              >
                <div className={`w-11 h-11 rounded-full ${reel.is_reposted ? "bg-emerald-500 text-slate-950" : "bg-black/50 text-white"} backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition shadow-lg`}>
                  <RepostIcon className="w-5 h-5" />
                </div>
                <span className={`text-[11px] font-bold ${reel.is_reposted ? "text-emerald-400" : "text-white"}`}>
                  {reel.total_reposts || 0}
                </span>
              </button>

              {/* Verify with AI (Vision + Audio) */}
              <button
                onClick={() => router.push(`/fact-check?post_id=${reel.id}&claim=${encodeURIComponent(reel.caption || '')}`)}
                className="flex flex-col items-center gap-1 group"
                title="Verify Reel Audio and Video with AI"
              >
                <div className="w-11 h-11 rounded-full bg-cyan-500/80 backdrop-blur-md flex items-center justify-center text-slate-950 group-hover:scale-110 transition shadow-lg">
                  <SparklesIcon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-cyan-300">AI Verify</span>
              </button>

              {/* Share */}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/Post/${reel.id}`);
                  showToast("Reel link copied!");
                }}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <ShareIcon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-white">Share</span>
              </button>
            </div>

            {/* Bottom Details & Author */}
            <div className="absolute left-0 right-14 bottom-0 p-4 bg-gradient-to-t from-black/90 via-black/40 to-transparent z-10 flex flex-col gap-2">
              <Link
                href={`/profile/${reel.username || reel.user}`}
                className="flex items-center gap-2.5 group"
              >
                <div className="w-9 h-9 rounded-full bg-slate-800 overflow-hidden ring-2 ring-cyan-400 shrink-0">
                  {reel.user_profile_picture ? (
                    <img src={reel.user_profile_picture} alt={reel.username} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-bold text-xs text-white">
                      {(reel.username || "U").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <span className="font-bold text-sm text-white group-hover:underline">
                  @{reel.username || `user${reel.user}`}
                </span>
              </Link>

              <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed">
                {reel.caption}
              </p>

              {reel.hashtags && reel.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {reel.hashtags.map((h) => (
                    <span key={h.id} className="text-[11px] text-cyan-300 font-semibold">
                      #{h.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Undo Repost Modal for Reels */}
      {undoReelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm glass-panel rounded-3xl p-6 border border-white/10 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-emerald-400">
                <RepostIcon className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">Undo Repost?</h3>
              </div>
              <button
                onClick={() => setUndoReelTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You have already reposted this Reel. Do you want to remove this repost from your feed?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setUndoReelTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition"
              >
                No, Keep
              </button>
              <button
                onClick={handleConfirmUndoRepost}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl shadow-md transition"
              >
                Yes, Cancel Repost
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}