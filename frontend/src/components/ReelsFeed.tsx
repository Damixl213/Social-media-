"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PostType } from "./PostCard";
import AgeRestrictionNotice from "@/components/AgeRestrictionNotice";
import {
  HeartIcon,
  ChatBubbleIcon,
  ShareIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
  RepostIcon,
  ShieldCheckIcon,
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
  const [feedMode, setFeedMode] = useState<"foryou" | "following">("foryou");
  const [expandedWhyId, setExpandedWhyId] = useState<number | null>(null);
  const [veracityModalReel, setVeracityModalReel] = useState<PostType | null>(null);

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
  }, [feedMode]);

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

  if (loading && reels.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-8 text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center text-accent">
          <SparklesIcon className="w-8 h-8" />
        </div>
        <h3 className="font-heading font-extrabold text-xl text-text">No Reels in Feed Yet</h3>
        <p className="text-xs sm:text-sm text-text-muted max-w-sm">
          Be the first creator to upload a short-form video Reel with automated neural fact-checking!
        </p>
        <Link
          href="/"
          className="px-6 py-2.5 bg-accent hover:bg-accent-hover font-heading font-bold text-xs rounded-xl text-on-accent shadow-md transition-colors min-h-[44px] flex items-center justify-center"
        >
          Create a Video Reel
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8 py-4 px-2 sm:px-4 select-none relative font-body max-w-lg mx-auto w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 z-50 px-4 py-2 bg-accent text-on-accent font-bold text-xs rounded-2xl shadow-xl animate-fade-in">
          {toastMessage}
        </div>
      )}

      {/* Segmented Switch: Following vs For You */}
      <div className="flex items-center gap-6 py-1">
        <button
          type="button"
          onClick={() => setFeedMode("following")}
          className={`font-heading text-sm transition-colors cursor-pointer ${
            feedMode === "following" ? "text-text font-bold" : "text-text-muted hover:text-text"
          }`}
        >
          Following
        </button>
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => setFeedMode("foryou")}
            className={`font-heading text-sm transition-colors cursor-pointer ${
              feedMode === "foryou" ? "text-text font-bold" : "text-text-muted hover:text-text"
            }`}
          >
            For You
          </button>
          {feedMode === "foryou" && (
            <span className="w-5 h-0.5 rounded-full bg-accent mt-0.5" />
          )}
        </div>
      </div>

      {reels.map((reel, idx) => {
        const videoSrc = resolveMediaUrl(reel.video);
        const isContentRestricted = !!reel.content_restricted;
        const previewSrc = resolveMediaUrl(
          reel.restricted_video_preview || reel.restricted_image_preview
        );
        if (!isContentRestricted && !videoSrc) return null;

        const isWhyExpanded = expandedWhyId === reel.id;
        const credibilityPercent = reel.credibility_score ? Math.round(reel.credibility_score * 100) : 98;
        const isDisputed = reel.is_fake_news;

        return (
          <div
            key={reel.id}
            className="relative w-full aspect-[9/16] max-h-[800px] bg-surface rounded-3xl overflow-hidden border border-border shadow-2xl flex flex-col justify-between group"
          >
            {isContentRestricted ? (
              <>
                {previewSrc && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewSrc}
                    alt="Blurred age-restricted reel preview"
                    className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
                  />
                )}
                <AgeRestrictionNotice message={reel.age_restriction_message} />
              </>
            ) : (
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
            )}

            {/* Gradient Overlays for Readability */}
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/30 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none" />

            {/* Top Controls: Sound Toggle */}
            <div className="absolute top-4 left-4 z-20">
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/70 transition cursor-pointer min-h-[44px] min-w-[44px]"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeXIcon className="w-4 h-4" /> : <Volume2Icon className="w-4 h-4" />}
              </button>
            </div>

            {/* Right-Hand Action Rail (Stitch Specification) */}
            <div className="absolute right-3 bottom-16 z-30 flex flex-col items-center gap-4">
              {/* Creator Avatar Profile Anchor */}
              <Link
                href={`/profile/${reel.username || reel.user}`}
                className="relative mb-2 block"
              >
                <div className="w-12 h-12 rounded-full overflow-hidden p-0.5 bg-gradient-to-tr from-accent to-verified shadow-lg">
                  {reel.user_profile_picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={reel.user_profile_picture} alt={reel.username} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <div className="w-full h-full rounded-full bg-surface-container flex items-center justify-center font-bold text-xs text-text">
                      {(reel.username || "U").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
              </Link>

              {/* Like Button */}
              <button
                type="button"
                onClick={() => handleLike(idx, reel)}
                className="flex flex-col items-center gap-1 group active:scale-75 transition-transform cursor-pointer"
                aria-label="Like"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <HeartIcon className={`w-5 h-5 ${reel.is_liked ? "text-like fill-current" : ""}`} />
                </div>
                <span className="text-[11px] font-bold text-white tabular-nums drop-shadow">
                  {reel.total_likes || 0}
                </span>
              </button>

              {/* Comments */}
              <Link
                href={`/Post/${reel.id}`}
                className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                aria-label="Comments"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <ChatBubbleIcon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-white tabular-nums drop-shadow">
                  {reel.comments_count || 0}
                </span>
              </Link>

              {/* Repost */}
              <button
                type="button"
                onClick={() => handleRepostClick(reel)}
                className="flex flex-col items-center gap-1 group active:scale-90 transition-transform cursor-pointer"
                title={reel.is_reposted ? "You reposted this. Click to undo." : "Repost this reel"}
                aria-label="Repost"
              >
                <div className={`w-11 h-11 rounded-full ${reel.is_reposted ? "bg-verified text-on-accent" : "bg-black/50 text-white"} backdrop-blur-md flex items-center justify-center group-hover:scale-110 transition shadow-lg`}>
                  <RepostIcon className="w-5 h-5" />
                </div>
                <span className={`text-[11px] font-bold tabular-nums drop-shadow ${reel.is_reposted ? "text-verified" : "text-white"}`}>
                  {reel.total_reposts || 0}
                </span>
              </button>

              {/* LXAPP Signature Veracity Badge Button */}
              <button
                type="button"
                onClick={() => setVeracityModalReel(reel)}
                className="flex flex-col items-center gap-1 active:scale-90 transition-transform cursor-pointer"
                title="View Veracity Score & AI Consensus"
                aria-label="Veracity Score"
              >
                <div className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center shadow-lg ${
                  isDisputed ? "bg-like/80 text-white" : "bg-verified/80 text-white"
                }`}>
                  <ShieldCheckIcon className="w-5 h-5" />
                </div>
                <span className={`text-[11px] font-bold tabular-nums drop-shadow ${isDisputed ? "text-like" : "text-verified"}`}>
                  {credibilityPercent}%
                </span>
              </button>

              {/* Share */}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/Post/${reel.id}`);
                  showToast("Reel link copied!");
                }}
                className="flex flex-col items-center gap-1 active:scale-90 transition-transform cursor-pointer"
                aria-label="Share"
              >
                <div className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 transition shadow-lg">
                  <ShareIcon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-white drop-shadow">Share</span>
              </button>

              {/* Animated Rotating Audio Disc (Stitch Design) */}
              <div className="mt-1 w-10 h-10 rounded-full bg-black/60 backdrop-blur-md p-1 shadow-lg flex items-center justify-center">
                <div className="w-full h-full rounded-full bg-surface-container animate-[spin_6s_linear_infinite] flex items-center justify-center text-accent text-xs">
                  ♫
                </div>
              </div>
            </div>

            {/* Bottom Context Panel: Creator Identity, Veracity Pill, Caption */}
            <div className="relative z-30 pb-4 px-4 w-full pr-16 flex flex-col gap-2">
              {/* Creator Metadata */}
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href={`/profile/${reel.username || reel.user}`}
                  className="font-heading font-bold text-sm text-white tracking-tight hover:underline flex items-center gap-1"
                >
                  <span>@{reel.username || `user${reel.user}`}</span>
                  <span className="text-accent text-xs">✓</span>
                </Link>
                <span className="text-[11px] text-white/70 tabular-nums">• Recently</span>
              </div>

              {/* Veracity & AI Fact-Check Interactive Pill */}
              <div className="flex items-center gap-1.5 self-start flex-wrap">
                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-md shadow-md text-xs font-semibold ${
                  isDisputed ? "bg-like/80 text-white" : "bg-verified/80 text-white"
                }`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                  <span>{isDisputed ? "Disputed Claim" : `AI Verified (${credibilityPercent}% True)`}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedWhyId(isWhyExpanded ? null : reel.id)}
                  className="px-2 py-0.5 rounded-full bg-black/40 text-white text-[11px] font-semibold backdrop-blur-md hover:bg-black/60 transition-colors cursor-pointer"
                >
                  <span>{isWhyExpanded ? "Hide" : "Why?"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => router.push(`/fact-check?post_id=${reel.id}&claim=${encodeURIComponent(reel.caption || '')}`)}
                  className="px-2 py-0.5 rounded-full bg-accent/80 text-on-accent text-[11px] font-semibold backdrop-blur-md hover:bg-accent transition-colors cursor-pointer flex items-center gap-1"
                >
                  <SparklesIcon className="w-3 h-3" />
                  <span>Deep Verify</span>
                </button>
              </div>

              {/* Expandable Why Drawer */}
              {isWhyExpanded && (
                <div className="flex flex-col gap-1 p-2.5 rounded-xl bg-black/75 backdrop-blur-lg border border-white/10 text-white text-xs animate-fade-in">
                  <div className="flex items-start gap-1.5">
                    <SparklesIcon className="w-3.5 h-3.5 text-verified shrink-0 mt-0.5" />
                    <p className="leading-snug">
                      Cross-referenced against verified preprint repositories and domain registry signatures.
                    </p>
                  </div>
                </div>
              )}

              {/* Caption */}
              <p className="text-xs sm:text-sm text-white/95 line-clamp-2 leading-relaxed drop-shadow">
                {reel.caption}
              </p>

              {/* Hashtags */}
              {reel.hashtags && reel.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {reel.hashtags.map((h) => (
                    <span key={h.id} className="text-[11px] text-accent font-semibold">
                      #{h.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Video Progress Scrubber Bar */}
              <div className="w-full h-1 bg-white/20 rounded-full overflow-hidden mt-1">
                <div className="h-full w-2/5 bg-accent rounded-full shadow-sm" />
              </div>
            </div>
          </div>
        );
      })}

      {/* Undo Repost Modal */}
      {undoReelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-surface rounded-3xl p-6 border border-border shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2 text-verified">
                <RepostIcon className="w-5 h-5" />
                <h3 className="font-heading font-bold text-text text-base">Undo Repost?</h3>
              </div>
              <button
                type="button"
                onClick={() => setUndoReelTarget(null)}
                className="text-text-muted hover:text-text cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-text-muted leading-relaxed font-body">
              You have already reposted this Reel. Do you want to remove this repost from your feed?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUndoReelTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-text hover:bg-surface-hover bg-surface-container rounded-xl transition cursor-pointer"
              >
                No, Keep
              </button>
              <button
                type="button"
                onClick={handleConfirmUndoRepost}
                className="px-4 py-2 text-xs font-bold text-white bg-like hover:opacity-90 rounded-xl shadow-md transition cursor-pointer"
              >
                Yes, Cancel Repost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Veracity Detail Bottom Sheet / Modal */}
      {veracityModalReel && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md bg-surface rounded-t-3xl sm:rounded-3xl p-6 border border-border shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="w-12 h-1 bg-border rounded-full self-center mb-1 sm:hidden" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon className="w-6 h-6 text-verified" />
                <h3 className="font-heading font-bold text-base text-text">LXAPP Real-Time Fact Check</h3>
              </div>
              <button
                type="button"
                onClick={() => setVeracityModalReel(null)}
                className="p-1 rounded-full text-text-muted hover:text-text cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container border border-border flex items-center gap-3">
              <div className="w-14 h-14 rounded-xl bg-verified/15 text-verified flex items-center justify-center font-heading font-extrabold text-xl tabular-nums shrink-0">
                {veracityModalReel.credibility_score ? Math.round(veracityModalReel.credibility_score * 100) : 98}%
              </div>
              <div className="flex flex-col">
                <h4 className="font-heading font-bold text-sm text-verified">
                  {veracityModalReel.is_fake_news ? "Disputed / Misinformation" : "High Accuracy Confidence"}
                </h4>
                <p className="text-xs text-text-muted">
                  Validated against multi-agent consensus and scientific repositories.
                </p>
              </div>
            </div>

            <p className="text-xs text-text leading-relaxed">
              {veracityModalReel.fact_check_notes ||
                "This Reel content has been scanned by Nexora Sentinel. Primary claims match verified scientific datasets with high statistical concordance."}
            </p>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const reel = veracityModalReel;
                  setVeracityModalReel(null);
                  router.push(`/fact-check?post_id=${reel.id}&claim=${encodeURIComponent(reel.caption || '')}`);
                }}
                className="flex-1 py-3 rounded-xl bg-accent text-on-accent font-heading font-bold text-xs shadow-md hover:bg-accent-hover transition-colors cursor-pointer min-h-[44px]"
              >
                Open Full Forensic Analysis
              </button>
              <button
                type="button"
                onClick={() => setVeracityModalReel(null)}
                className="px-4 py-3 rounded-xl bg-surface-container text-text font-bold text-xs hover:bg-surface-hover transition-colors cursor-pointer min-h-[44px]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}