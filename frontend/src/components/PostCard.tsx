"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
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
  post_type?: "post" | "reel";
  hashtags?: { id: number; name: string }[];
  credibility_score?: number;
  is_fake_news?: boolean;
  ai_review?: string | null;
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

  const isOwner = user?.id === post.user || user?.is_staff;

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

    const res = await api.post(`/posts/like/${post.id}/`);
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
    const res = await api.post(`/posts/repost/${post.id}/`, {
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

    const res = await api.post(`/posts/repost/${post.id}/`, { action: "undo" });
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
      showToast("Post deleted.");
    } else {
      showToast("Failed to delete post.");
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
          message: res.data?.message || res.data?.error || "🙄 That is your 5th spicy comment in a row. Even our automated bots are feeling personally attacked at this point. We’ve locked your typing fingers for 24 hours to give our servers a break from the attitude.",
          restricted: true,
          strike: res.data?.strike_count || 5,
        });
      } else if (res.data?.offensive) {
        setModerationAlert({
          title: "Community Guidelines Notice",
          message: res.data?.message || res.data?.error || "Add a comment ? This comment may be offensive or violate our Community Guidelines :)",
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

  const imageUrl = resolveMediaUrl(post.image);
  const videoUrl = resolveMediaUrl(post.video);

  return (
    <article className="relative border-b border-white/10 p-4 hover:bg-white/[0.02] transition-colors">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="absolute top-2 right-4 z-30 px-3 py-1.5 bg-cyan-500 text-slate-950 font-bold text-xs rounded-xl shadow-lg animate-fade-in">
          {toastMessage}
        </div>
      )}

      {/* Post Header */}
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-3">
          <Link href={`/profile/${post.username || post.user}`} className="group">
            <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm group-hover:ring-2 ring-cyan-400 transition">
              {post.user_profile_picture ? (
                <img src={post.user_profile_picture} alt={post.username} className="w-full h-full object-cover" />
              ) : (
                (post.username || "User").slice(0, 2).toUpperCase()
              )}
            </div>
          </Link>

          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                href={`/profile/${post.username || post.user}`}
                className="font-bold text-sm text-white hover:text-cyan-400 transition"
              >
                {post.username || `User ${post.user}`}
              </Link>
              <span className="text-xs text-slate-500">@{post.username || `user${post.user}`}</span>
              <span className="text-xs text-slate-600">&middot;</span>
              <time className="text-xs text-slate-500">{formatRelativeTime(post.created_at)}</time>
            </div>

            {post.post_type === "reel" && (
              <span className="text-[10px] text-purple-400 font-semibold tracking-wide uppercase">
                Reel
              </span>
            )}
          </div>
        </div>

        {/* Top Right Options Menu */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <MoreHorizontalIcon className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-full mt-1 glass-panel rounded-2xl p-1.5 shadow-2xl z-40 border border-white/10 flex flex-col gap-1 min-w-[140px] animate-fade-in">
              <button
                onClick={() => {
                  setShowMenu(false);
                  handleShare();
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition text-left"
              >
                <ShareIcon className="w-3.5 h-3.5" />
                <span>Copy Link</span>
              </button>

              <button
                onClick={() => {
                  setShowMenu(false);
                  router.push(`/fact-check?claim=${encodeURIComponent(post.caption)}`);
                }}
                className="flex items-center gap-2.5 px-3 py-2 text-xs text-cyan-300 hover:bg-cyan-500/10 rounded-xl transition text-left"
              >
                <SparklesIcon className="w-3.5 h-3.5" />
                <span>Fact-Check with AI</span>
              </button>

              {isOwner && (
                <button
                  onClick={() => {
                    setShowMenu(false);
                    handleDelete();
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 rounded-xl transition text-left"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete Post</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Post Content */}
      <div className="pl-0 md:pl-13">
        {/* Caption */}
        <p className="text-sm md:text-base text-slate-100 whitespace-pre-wrap leading-relaxed mb-3">
          {post.caption}
        </p>

        {/* AI Credibility & Safety Badge */}
        {post.is_fake_news ? (
          <div className="mb-3 p-3 bg-red-950/40 border border-red-500/30 rounded-2xl flex items-start gap-2.5">
            <AlertCircleIcon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <p className="font-bold text-red-300">Flagged as Potential Misinformation</p>
              <p className="text-red-200/80 mt-0.5">
                AI Fact-Checking flagged this post. Verify sources before sharing.
              </p>
              {post.ai_review && (
                <button
                  onClick={() => setShowAiDetails(!showAiDetails)}
                  className="text-cyan-400 hover:underline mt-1 font-semibold block"
                >
                  {showAiDetails ? "Hide explanation" : "View AI breakdown"}
                </button>
              )}
              {showAiDetails && post.ai_review && (
                <p className="mt-2 p-2 bg-black/40 rounded-xl text-slate-300 border border-white/5 font-mono text-[11px]">
                  {post.ai_review}
                </p>
              )}
            </div>
          </div>
        ) : post.credibility_score && post.credibility_score >= 0.7 ? (
          <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold rounded-full">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>High Credibility Score ({Math.round(post.credibility_score * 100)}%)</span>
          </div>
        ) : null}

        {/* Hashtags */}
        {post.hashtags && post.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {post.hashtags.map((tag) => (
              <Link
                key={tag.id}
                href={`/explore?q=%23${tag.name}`}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium hover:underline"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Image Attachment */}
        {imageUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-slate-900 mb-3 max-h-[480px] flex items-center justify-center">
            <img src={imageUrl} alt="Post attachment" className="w-full h-auto max-h-[480px] object-cover" />
          </div>
        )}

        {/* Video Attachment */}
        {videoUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black mb-3 max-h-[480px] flex items-center justify-center">
            <video src={videoUrl} controls preload="metadata" className="w-full max-h-[480px] rounded-2xl" />
          </div>
        )}

        {/* Action Toolbar */}
        <div className="flex items-center justify-between pt-2 text-slate-400 max-w-md">
          {/* Like */}
          <button
            onClick={handleLike}
            className={`flex items-center gap-1.5 text-xs font-semibold p-1.5 rounded-xl transition group ${
              isLiked ? "text-rose-500" : "hover:text-rose-400 hover:bg-rose-500/10"
            }`}
          >
            <HeartIcon className={`w-4 h-4 ${isLiked ? "fill-current scale-110" : "group-hover:scale-110"} transition-transform`} />
            <span>{likesCount}</span>
          </button>

          {/* Comments Toggle */}
          <button
            onClick={toggleComments}
            className="flex items-center gap-1.5 text-xs font-semibold p-1.5 rounded-xl hover:text-cyan-400 hover:bg-cyan-500/10 transition group"
          >
            <ChatBubbleIcon className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span>{commentsCount}</span>
          </button>

          {/* Repost */}
          <button
            onClick={handleRepostClick}
            disabled={repostLoading}
            className={`flex items-center gap-1.5 text-xs font-semibold p-1.5 rounded-xl transition group ${
              isReposted
                ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                : "hover:text-emerald-400 hover:bg-emerald-500/10"
            }`}
            title={isReposted ? "You reposted this. Click to undo." : "Repost this to your feed"}
          >
            <RepostIcon className={`w-4 h-4 ${isReposted ? "text-emerald-400 scale-110" : "group-hover:scale-110"} transition-transform`} />
            <span>{repostsCount}</span>
          </button>

          {/* Verify with AI (Multimodal Vision + Audio) */}
          <button
            onClick={() => router.push(`/fact-check?post_id=${post.id}&claim=${encodeURIComponent(post.caption || '')}`)}
            className="flex items-center gap-1.5 text-xs font-semibold p-1.5 rounded-xl hover:text-purple-400 hover:bg-purple-500/10 transition group"
            title="Fact-check video, audio, and claims with Multimodal AI"
          >
            <SparklesIcon className="w-4 h-4 group-hover:scale-110 transition-transform text-purple-400" />
            <span className="hidden sm:inline">AI Fact Check</span>
          </button>

          {/* Share */}
          <button
            onClick={handleShare}
            className="p-1.5 rounded-xl hover:text-white hover:bg-white/10 transition"
            title="Share post"
          >
            <ShareIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Comments Section */}
        {showComments && (
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-col gap-3 animate-fade-in">
            {/* Comment Input */}
            <form onSubmit={handleSendComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-3 py-2 bg-slate-900/80 border border-white/10 rounded-xl text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-3 py-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-1 shrink-0"
              >
                <SendIcon className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </form>

            {/* Comments List */}
            {loadingComments ? (
              <p className="text-xs text-slate-400 py-2">Loading comments...</p>
            ) : comments.length > 0 ? (
              <div className="flex flex-col gap-2.5 max-h-60 overflow-y-auto pr-1">
                {comments.map((c) => {
                  const isAuthor = user?.id === c.user;
                  const canEdit = isAuthor && isWithin48Hours(c.created_at);
                  const isEditingThis = editingCommentId === c.id;

                  return (
                    <div key={c.id} className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex flex-col gap-1.5 group">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-xs text-white">
                            {c.user_profile_picture ? (
                              <img src={c.user_profile_picture} alt={c.username} className="w-full h-full object-cover" />
                            ) : (
                              (c.username || "U").slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <span className="font-bold text-xs text-white">@{c.username || `user${c.user}`}</span>
                          <time className="text-[10px] text-slate-500">{formatRelativeTime(c.created_at)}</time>
                        </div>

                        {/* Comment Action Buttons (Edit <= 48h, Delete own) */}
                        <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition">
                          {canEdit && !isEditingThis && (
                            <button
                              type="button"
                              onClick={() => handleStartEditComment(c)}
                              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-semibold px-1.5 py-0.5 rounded bg-cyan-500/10 hover:bg-cyan-500/20"
                            >
                              Edit
                            </button>
                          )}

                          {(isAuthor || isOwner) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-[11px] text-red-400 hover:text-red-300 font-semibold p-1 rounded hover:bg-red-500/10"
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
                            className="w-full px-3 py-1.5 bg-slate-900 border border-cyan-400 rounded-xl text-xs text-white outline-none"
                            autoFocus
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingEditComment || !editingCommentText.trim()}
                              onClick={() => handleSaveEditComment(c.id)}
                              className="px-2.5 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition disabled:opacity-50"
                            >
                              {savingEditComment ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditComment}
                              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-slate-300 text-xs rounded-lg transition"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-200 pl-9 leading-relaxed whitespace-pre-wrap">{c.comment}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-1">No comments yet. Be the first to comment!</p>
            )}
          </div>
        )}
      </div>

      {/* Undo Repost Confirmation Modal */}
      {showUndoRepostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm glass-panel rounded-3xl p-6 border border-white/10 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-emerald-400">
                <RepostIcon className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">Undo Repost?</h3>
              </div>
              <button
                onClick={() => setShowUndoRepostModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You have already reposted this post. Do you want to remove this repost from your feed?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowUndoRepostModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition"
              >
                No, Keep
              </button>
              <button
                onClick={handleConfirmUndoRepost}
                disabled={repostLoading}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-xl shadow-md transition"
              >
                {repostLoading ? "Removing..." : "Yes, Cancel Repost"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Comment Moderation / 24h Lockout Modal */}
      {moderationAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 border border-red-500/40 shadow-2xl flex flex-col gap-4 bg-gradient-to-br from-red-950/40 via-slate-900 to-slate-950">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-red-400">
                <AlertCircleIcon className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">{moderationAlert.title}</h3>
              </div>
              <button
                onClick={() => setModerationAlert(null)}
                className="text-slate-400 hover:text-white"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
              {moderationAlert.message}
            </p>

            {moderationAlert.strike && (
              <div className="flex items-center gap-2 text-[11px] text-amber-400 font-semibold bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                <span>⚠️ Strike {moderationAlert.strike} / 5</span>
                <span className="text-slate-400">&middot; 5 strikes triggers a 24-hour timeout.</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setModerationAlert(null)}
                className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white font-bold text-xs rounded-xl shadow-lg transition"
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