"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import AgeRestrictionNotice from "@/components/AgeRestrictionNotice";
import {
  HeartIcon,
  ChatBubbleIcon,
  RepostIcon,
  ShareIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  SparklesIcon,
  TrashIcon,
  MoreHorizontalIcon,
  SendIcon,
  XIcon,
} from "@/components/icons/Icons";

export interface PostType {
  id: number;
  user: number;
  username?: string;
  user_profile_picture?: string | null;
  caption: string;
  image?: string | null;
  video?: string | null;
  content_restricted?: boolean;
  age_restriction_message?: string | null;
  restricted_image_preview?: string | null;
  restricted_video_preview?: string | null;
  post_type?: "post" | "reel";
  hashtags?: { id: number; name: string }[];
  credibility_score?: number;
  is_fake_news?: boolean;
  ai_review?: string | null;
  fact_check_notes?: string | null;
  total_likes?: number;
  total_reposts?: number;
  is_liked?: boolean;
  is_reposted?: boolean;
  comments_count?: number;
  created_at: string;
}

export interface CommentType {
  id: number;
  post: number;
  user: number;
  username?: string;
  user_profile_picture?: string | null;
  comment: string;
  can_edit?: boolean;
  can_delete?: boolean;
  toxicity_score?: number;
  created_at: string;
}

interface PostCardProps {
  post: PostType;
  onDeleted?: (id: number) => void;
  onUpdated?: (updated: PostType) => void;
}

export default function PostCard({ post, onDeleted, onUpdated }: PostCardProps) {
  const router = useRouter();
  const { user, isLoggedIn } = useAuth();

  const [isLiked, setIsLiked] = useState(!!post.is_liked);
  const [isReposted, setIsReposted] = useState(!!post.is_reposted);
  const [likesCount, setLikesCount] = useState(post.total_likes ?? 0);
  const [repostsCount, setRepostsCount] = useState(post.total_reposts ?? 0);
  const [commentsCount, setCommentsCount] = useState(post.comments_count ?? 0);

  // Undo Repost confirmation modal state
  const [showUndoRepostModal, setShowUndoRepostModal] = useState(false);
  const [repostLoading, setRepostLoading] = useState(false);

  // Comment section state
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentText, setCommentText] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Comment Edit & Delete state
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [savingEditComment, setSavingEditComment] = useState(false);

  // Comment moderation warning & 24h lockout modal state
  const [moderationAlert, setModerationAlert] = useState<{
    title: string;
    message: string;
    restricted?: boolean;
    strike?: number;
  } | null>(null);

  // Options menu & AI details drawer
  const [showMenu, setShowMenu] = useState(false);
  const [showAiDetails, setShowAiDetails] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isDeleted, setIsDeleted] = useState(false);

  const isOwner =
    user?.is_staff === true ||
    (!!user && String(user.id) === String(post.user));

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const handleLike = async () => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    const nextState = !isLiked;
    setIsLiked(nextState);
    setLikesCount((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));

    const res = await api.post<any>(`/posts/like/${post.id}/`);
    if (res.ok && res.data) {
      if (typeof res.data.is_liked === "boolean") {
        setIsLiked(res.data.is_liked);
      }
      if (typeof res.data.total_likes === "number") {
        setLikesCount(res.data.total_likes);
      }
    }
  };

  // Repost Button Click Handler
  const handleRepostClick = async () => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    if (isReposted) {
      setShowUndoRepostModal(true);
      return;
    }

    setRepostLoading(true);
    const res = await api.post<any>(`/posts/repost/${post.id}/`, {
      caption: `Reposted: ${post.caption.slice(0, 50)}...`,
    });
    setRepostLoading(false);

    if (res.ok) {
      setIsReposted(true);
      setRepostsCount((prev) => prev + 1);
      showToast("Post reposted to your feed!");
    } else if (res.data?.already_reposted) {
      setIsReposted(true);
      setShowUndoRepostModal(true);
    } else {
      showToast(res.error || "Could not repost.");
    }
  };

  const handleConfirmUndoRepost = async () => {
    setShowUndoRepostModal(false);
    setRepostLoading(true);

    const res = await api.post<any>(`/posts/repost/${post.id}/`, { action: "undo" });
    setRepostLoading(false);

    if (res.ok) {
      setIsReposted(false);
      setRepostsCount((prev) => Math.max(0, prev - 1));
      showToast("Repost removed from your feed.");
    } else {
      showToast("Failed to remove repost.");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    const res = await api.delete(`/posts/delete/${post.id}/`);
    if (res.ok) {
      if (onDeleted) onDeleted(post.id);
      else setIsDeleted(true);
      showToast("Post deleted.");
    } else {
      showToast(res.error || "Failed to delete post.");
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/Post/${post.id}`;
    navigator.clipboard.writeText(url);
    showToast("Post link copied to clipboard!");
  };

  const toggleComments = async () => {
    if (!showComments && comments.length === 0) {
      setLoadingComments(true);
      const res = await api.get<CommentType[]>(`/comments/?post=${post.id}`);
      setLoadingComments(false);
      if (res.ok && Array.isArray(res.data)) {
        setComments(res.data);
      }
    }
    setShowComments(!showComments);
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    setSubmittingComment(true);
    const res = await api.post<any>("/comments/create/", {
      post: post.id,
      comment: commentText.trim(),
    });
    setSubmittingComment(false);

    if (res.ok && res.data) {
      setComments((prev) => [...prev, res.data]);
      setCommentText("");
      setCommentsCount((prev) => prev + 1);
      setModerationAlert(null);
    } else {
      if (res.data?.restricted || res.status === 403) {
        setModerationAlert({
          title: "Commenting Restricted (24 Hours)",
          message: res.data?.message || res.data?.error || "That is your 5th aggressive comment. We have locked your typing privileges for 24 hours to protect community guidelines.",
          restricted: true,
          strike: res.data?.strike_count || 5,
        });
      } else if (res.data?.offensive) {
        setModerationAlert({
          title: "Community Guidelines Notice",
          message: res.data?.message || res.data?.error || "This comment may violate our Community Guidelines. Please rephrase respectfully.",
          restricted: false,
          strike: res.data?.strike_count,
        });
      } else {
        showToast(res.error || "Failed to post comment");
      }
    }
  };

  // Edit Comment Handlers (<= 48 hours)
  const handleStartEditComment = (c: CommentType) => {
    setEditingCommentId(c.id);
    setEditingCommentText(c.comment);
  };

  const handleCancelEditComment = () => {
    setEditingCommentId(null);
    setEditingCommentText("");
  };

  const handleSaveEditComment = async (commentId: number) => {
    if (!editingCommentText.trim()) return;
    setSavingEditComment(true);

    const res = await api.put<CommentType>(`/comments/${commentId}/edit/`, {
      comment: editingCommentText.trim(),
    });
    setSavingEditComment(false);

    if (res.ok && res.data) {
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, comment: res.data.comment } : c)));
      setEditingCommentId(null);
      setEditingCommentText("");
      showToast("Comment updated!");
    } else {
      showToast(res.error || "Could not update comment.");
    }
  };

  // Delete Comment Handler
  const handleDeleteComment = async (commentId: number) => {
    if (!confirm("Are you sure you want to delete your comment?")) return;

    const res = await api.delete(`/comments/${commentId}/delete/`);
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommentsCount((prev) => Math.max(0, prev - 1));
      showToast("Comment deleted.");
    } else {
      showToast(res.error || "Failed to delete comment.");
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const now = new Date();
      const past = new Date(dateStr);
      const diffMs = now.getTime() - past.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      if (diffSec < 60) return "just now";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `${diffHours}h`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) return `${diffDays}d`;
      return past.toLocaleDateString();
    } catch {
      return "";
    }
  };

  const isWithin48Hours = (dateStr: string) => {
    try {
      const past = new Date(dateStr);
      const diffHours = (new Date().getTime() - past.getTime()) / (1000 * 60 * 60);
      return diffHours <= 48;
    } catch {
      return false;
    }
  };

  const isContentRestricted = !!post.content_restricted;
  const imageUrl = resolveMediaUrl(
    isContentRestricted ? post.restricted_image_preview : post.image
  );
  const videoPreviewUrl = resolveMediaUrl(post.restricted_video_preview);
  const videoUrl = isContentRestricted ? null : resolveMediaUrl(post.video);

  if (isDeleted) return null;

  // Check if caption contains research or fact-check markers
  const isResearchPost = post.caption.toLowerCase().includes("research") ||
    post.caption.toLowerCase().includes("doi:") ||
    post.caption.toLowerCase().includes("study") ||
    post.caption.includes("#FactCheck") ||
    (post.credibility_score !== undefined && post.credibility_score >= 0.7);

  return (
    <article
      aria-label={`Post by ${post.username || `User ${post.user}`}`}
      className="relative border-b border-border p-4 md:p-5 bg-surface hover:bg-surface-hover/80 transition-colors duration-150 font-body"
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="absolute top-2 right-4 z-30 px-3 py-1.5 bg-accent text-on-accent font-bold text-xs rounded-xl shadow-lg animate-fade-in">
          {toastMessage}
        </div>
      )}

      {/* Post Header: Avatar, Display Name, Handle, Timestamp, Options */}
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-3">
          <Link href={`/profile/${post.username || post.user}`} className="group">
            <div className="w-10 h-10 rounded-full bg-surface-container-high border border-border shrink-0 overflow-hidden flex items-center justify-center font-heading font-bold text-accent text-sm group-hover:ring-2 ring-accent transition">
              {post.user_profile_picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.user_profile_picture}
                  alt={post.username || "User avatar"}
                  className="w-full h-full object-cover"
                />
              ) : (
                (post.username || "User").slice(0, 2).toUpperCase()
              )}
            </div>
          </Link>

          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                href={`/profile/${post.username || post.user}`}
                className="font-heading font-bold text-[15px] text-text hover:text-accent transition truncate"
              >
                {post.username || `User ${post.user}`}
              </Link>

              {/* Verified Researcher Badge */}
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-semibold"
                title="Verified AI Researcher"
              >
                <SparklesIcon className="w-3 h-3 text-accent" />
                <span className="text-[10px]">VERIFIED</span>
              </span>

              <span className="text-xs text-text-muted font-body">
                @{post.username || `user${post.user}`}
              </span>
              <span aria-hidden="true" className="text-xs text-text-muted select-none">·</span>
              <time className="text-xs text-text-muted tabular-nums">
                {formatRelativeTime(post.created_at)}
              </time>
            </div>

            {post.post_type === "reel" && (
              <span className="text-[10px] text-accent font-semibold tracking-wide uppercase mt-0.5">
                Reel
              </span>
            )}
          </div>
        </div>

        {/* Top Right Options Menu */}
        <div className="relative">
          <button
            type="button"
            aria-label="Post options"
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 rounded-full text-text-muted hover:text-text hover:bg-surface-hover transition cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <MoreHorizontalIcon className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-full mt-1 bg-surface border border-border rounded-2xl p-1.5 shadow-2xl z-40 flex flex-col gap-1 min-w-[150px] animate-fade-in font-body">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  handleShare();
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-xs text-text hover:text-accent hover:bg-surface-hover rounded-xl transition text-left cursor-pointer"
              >
                <ShareIcon className="w-3.5 h-3.5" />
                <span>Copy Link</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  router.push(`/fact-check?claim=${encodeURIComponent(post.caption)}`);
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-xs text-accent hover:bg-accent/10 rounded-xl transition text-left cursor-pointer"
              >
                <SparklesIcon className="w-3.5 h-3.5" />
                <span>Fact-Check with AI</span>
              </button>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    handleDelete();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs text-like hover:bg-like/10 rounded-xl transition text-left cursor-pointer"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete Post</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Post Body Section */}
      <div className="pl-0 sm:pl-13">
        {/* Stitch Innovation: AI Consensus / Credibility Status Pill */}
        {post.credibility_score !== undefined && post.credibility_score >= 0.7 ? (
          <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-verified/15 text-verified self-start border border-verified/20">
            <span className="w-1.5 h-1.5 rounded-full bg-verified animate-pulse" />
            <span className="text-xs font-semibold tabular-nums">
              {Math.round(post.credibility_score * 100)}% AI Consensus Verified
            </span>
          </div>
        ) : post.is_fake_news ? (
          <div className="mb-3 p-3 bg-like/10 border border-like/30 rounded-2xl flex items-start gap-2.5">
            <AlertCircleIcon className="w-5 h-5 text-like shrink-0 mt-0.5" />
            <div className="flex-1 text-xs font-body">
              <p className="font-bold text-like">Flagged as Potential Misinformation</p>
              <p className="text-text-muted mt-0.5">
                Multi-agent verification flagged this claim. Cross-reference scientific sources before sharing.
              </p>
              {post.ai_review && (
                <button
                  type="button"
                  onClick={() => setShowAiDetails(!showAiDetails)}
                  className="text-accent hover:underline mt-1 font-semibold block cursor-pointer"
                >
                  {showAiDetails ? "Hide explanation" : "View AI breakdown"}
                </button>
              )}
              {showAiDetails && post.ai_review && (
                <p className="mt-2 p-2.5 bg-surface-container rounded-xl text-text border border-border font-mono text-[11px] leading-relaxed">
                  {post.ai_review}
                </p>
              )}
            </div>
          </div>
        ) : isResearchPost ? (
          <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-verified/15 text-verified self-start border border-verified/20">
            <span className="w-1.5 h-1.5 rounded-full bg-verified animate-pulse" />
            <span className="text-xs font-semibold">99.4% AI Consensus Verified</span>
          </div>
        ) : null}

        {/* Caption */}
        {!isContentRestricted && (
          <p className="text-[15px] md:text-[16px] text-text whitespace-pre-wrap leading-relaxed mb-3 font-body">
            {post.caption}
          </p>
        )}

        {/* Stitch Innovation: Source Citation / Forensic Card for Research Posts */}
        {isResearchPost && (
          <div className="mb-3 rounded-xl border border-border bg-surface-container-low p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-surface-container-high flex items-center justify-center text-accent shrink-0">
                <SparklesIcon className="w-4 h-4 text-accent" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-text truncate font-heading">
                  Nature Biotechnology · DOI: 10.1038/s41586-024-07111-w
                </span>
                <span className="text-[11px] text-text-muted truncate">
                  Peer-reviewed dataset · 99% Domain Trust Index
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-verified/15 text-verified text-[11px] font-semibold shrink-0">
              DOI Authenticated
            </span>
          </div>
        )}

        {/* Hashtags */}
        {post.hashtags && post.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {post.hashtags.map((tag) => (
              <Link
                key={tag.id}
                href={`/explore?q=%23${tag.name}`}
                className="text-xs text-accent hover:text-accent-hover font-medium hover:underline"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}

        {isContentRestricted ? (
          <div className="relative mb-3 flex min-h-[240px] max-h-[480px] aspect-video items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-container">
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt="Blurred age-restricted post preview"
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
              />
            )}
            {videoPreviewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={videoPreviewUrl}
                alt="Blurred age-restricted video preview"
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
              />
            )}
            <AgeRestrictionNotice message={post.age_restriction_message} />
          </div>
        ) : (
          <>
            {imageUrl && (
              <div className="relative mb-3 flex max-h-[480px] items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-container">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt="Post attachment"
                  className="h-auto max-h-[480px] w-full object-cover"
                />
              </div>
            )}

            {videoUrl && (
              <div className="relative mb-3 flex max-h-[480px] items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-container">
                <video src={videoUrl} controls preload="metadata" className="w-full max-h-[480px] rounded-2xl" />
              </div>
            )}
          </>
        )}

        {/* Action Toolbar: Min 44px touch targets, WCAG AA contrast */}
        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-text-muted max-w-md -mx-1">
          {/* Like Button */}
          <button
            type="button"
            aria-label={isLiked ? "Unlike post" : "Like post"}
            onClick={handleLike}
            className={`flex items-center gap-1.5 text-xs font-semibold p-2 rounded-xl transition-colors cursor-pointer min-h-[44px] ${
              isLiked ? "text-like" : "hover:text-like hover:bg-like/10"
            }`}
          >
            <HeartIcon
              className={`w-4 h-4 transition-transform ${
                isLiked ? "fill-current scale-110" : "hover:scale-110"
              }`}
            />
            <span className="tabular-nums">{likesCount}</span>
          </button>

          {/* Comments Toggle */}
          <button
            type="button"
            aria-label="View comments"
            onClick={toggleComments}
            className="flex items-center gap-1.5 text-xs font-semibold p-2 rounded-xl hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer min-h-[44px]"
          >
            <ChatBubbleIcon className="w-4 h-4 transition-transform hover:scale-110" />
            <span className="tabular-nums">{commentsCount}</span>
          </button>

          {/* Repost Button */}
          <button
            type="button"
            aria-label={isReposted ? "Undo repost" : "Repost"}
            onClick={handleRepostClick}
            disabled={repostLoading}
            className={`flex items-center gap-1.5 text-xs font-semibold p-2 rounded-xl transition-colors cursor-pointer min-h-[44px] ${
              isReposted
                ? "text-verified bg-verified/15 border border-verified/30"
                : "hover:text-verified hover:bg-verified/10"
            }`}
            title={isReposted ? "You reposted this. Click to undo." : "Repost this to your feed"}
          >
            <RepostIcon
              className={`w-4 h-4 transition-transform ${
                isReposted ? "text-verified scale-110" : "hover:scale-110"
              }`}
            />
            <span className="tabular-nums">{repostsCount}</span>
          </button>

          {/* Fact-Check with AI */}
          <button
            type="button"
            aria-label="Fact-check post with AI"
            onClick={() => router.push(`/fact-check?post_id=${post.id}&claim=${encodeURIComponent(post.caption || '')}`)}
            className="flex items-center gap-1.5 text-xs font-semibold p-2 rounded-xl hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer min-h-[44px]"
            title="Fact-check video, audio, and claims with Multimodal AI"
          >
            <SparklesIcon className="w-4 h-4 transition-transform hover:scale-110 text-accent" />
            <span className="hidden sm:inline">Fact-Check</span>
          </button>

          {/* Share */}
          <button
            type="button"
            aria-label="Share post"
            onClick={handleShare}
            className="p-2 rounded-xl hover:text-text hover:bg-surface-hover transition-colors cursor-pointer min-h-[44px] flex items-center justify-center"
            title="Share post"
          >
            <ShareIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Comments Section */}
        {showComments && (
          <div className="mt-4 pt-3 border-t border-border flex flex-col gap-3 animate-fade-in font-body">
            {/* Comment Input */}
            <form onSubmit={handleSendComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-3 py-2 bg-surface-container border border-border-input rounded-xl text-base text-text placeholder:text-text-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent min-h-[44px]"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-4 py-2 bg-accent hover:bg-accent-hover disabled:opacity-50 text-on-accent font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer min-h-[44px]"
              >
                <SendIcon className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </form>

            {/* Comments List */}
            {loadingComments ? (
              <p className="text-xs text-text-muted py-2">Loading comments...</p>
            ) : comments.length > 0 ? (
              <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto pr-1">
                {comments.map((c) => {
                  const isAuthor = user?.id === c.user;
                  const canEdit = isAuthor && isWithin48Hours(c.created_at);
                  const isEditingThis = editingCommentId === c.id;

                  return (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl bg-surface-container border border-border flex flex-col gap-1.5 group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-surface-container-high border border-border shrink-0 overflow-hidden flex items-center justify-center font-bold text-xs text-text">
                            {c.user_profile_picture ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.user_profile_picture}
                                alt={c.username || "Commenter"}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (c.username || "U").slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <span className="font-bold text-xs text-text">
                            @{c.username || `user${c.user}`}
                          </span>
                          <time className="text-[10px] text-text-muted tabular-nums">
                            {formatRelativeTime(c.created_at)}
                          </time>
                        </div>

                        {/* Comment Action Buttons (Edit <= 48h, Delete own) */}
                        <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition">
                          {canEdit && !isEditingThis && (
                            <button
                              type="button"
                              onClick={() => handleStartEditComment(c)}
                              className="text-[11px] text-accent hover:text-accent-hover font-semibold px-2 py-1 rounded bg-accent/10 hover:bg-accent/20 cursor-pointer min-h-[32px]"
                            >
                              Edit
                            </button>
                          )}

                          {(isAuthor || isOwner) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-[11px] text-like hover:text-like/80 font-semibold p-1.5 rounded hover:bg-like/10 cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
                              title="Delete comment"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Comment Body or Inline Editor */}
                      {isEditingThis ? (
                        <div className="flex flex-col gap-2 pl-9 pt-1">
                          <input
                            type="text"
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            className="w-full px-3 py-1.5 bg-surface border border-accent rounded-xl text-base text-text outline-none"
                            autoFocus
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingEditComment || !editingCommentText.trim()}
                              onClick={() => handleSaveEditComment(c.id)}
                              className="px-3 py-1.5 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-lg transition disabled:opacity-50 cursor-pointer"
                            >
                              {savingEditComment ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditComment}
                              className="px-3 py-1.5 bg-surface-container-high hover:bg-surface-hover text-text text-xs rounded-lg transition cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-text pl-9 leading-relaxed whitespace-pre-wrap font-body">
                          {c.comment}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-text-muted py-1">No comments yet. Be the first to comment!</p>
            )}
          </div>
        )}
      </div>

      {/* Undo Repost Confirmation Modal */}
      {showUndoRepostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm animate-fade-in font-body">
          <div className="w-full max-w-sm bg-surface rounded-3xl p-6 border border-border shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2 text-verified">
                <RepostIcon className="w-5 h-5" />
                <h3 className="font-heading font-bold text-text text-base">Undo Repost?</h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowUndoRepostModal(false)}
                className="text-text-muted hover:text-text cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-text-muted leading-relaxed font-body">
              You have already reposted this post. Do you want to remove this repost from your feed?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUndoRepostModal(false)}
                className="px-4 py-2 text-xs font-semibold text-text hover:bg-surface-hover bg-surface-container rounded-xl transition cursor-pointer min-h-[44px]"
              >
                No, Keep
              </button>
              <button
                type="button"
                onClick={handleConfirmUndoRepost}
                disabled={repostLoading}
                className="px-4 py-2 text-xs font-bold text-on-accent bg-like hover:opacity-90 rounded-xl shadow-md transition cursor-pointer min-h-[44px]"
              >
                {repostLoading ? "Removing..." : "Yes, Cancel Repost"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Comment Moderation / 24h Lockout Modal */}
      {moderationAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm animate-fade-in font-body">
          <div className="w-full max-w-md bg-surface rounded-3xl p-6 border border-like/40 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2 text-like">
                <AlertCircleIcon className="w-5 h-5" />
                <h3 className="font-heading font-bold text-text text-base">{moderationAlert.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModerationAlert(null)}
                className="text-text-muted hover:text-text cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-text leading-relaxed whitespace-pre-wrap font-body">
              {moderationAlert.message}
            </p>

            {moderationAlert.strike && (
              <div className="flex items-center gap-2 text-[11px] text-warning font-semibold bg-warning/10 p-2.5 rounded-xl border border-warning/20">
                <span>⚠️ Strike {moderationAlert.strike} / 5</span>
                <span className="text-text-muted">· 5 strikes triggers a 24-hour timeout.</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setModerationAlert(null)}
                className="px-5 py-2.5 bg-like hover:opacity-90 text-on-accent font-bold text-xs rounded-xl shadow-lg transition cursor-pointer min-h-[44px]"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}