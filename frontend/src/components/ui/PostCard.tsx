"use client";

import React, { useState } from "react";
import {
  HeartIcon,
  ChatBubbleIcon,
  RepostIcon,
  ShareIcon,
} from "@/components/icons/Icons";

export interface PostCardAuthor {
  name: string;
  handle: string;
  avatarUrl?: string;
}

export interface PostCardProps {
  id?: string | number;
  author: PostCardAuthor;
  content: string;
  timestamp: string;
  rawTimestamp?: string;
  initialLikes?: number;
  initialLiked?: boolean;
  initialReposts?: number;
  initialReposted?: boolean;
  initialReplies?: number;
  onLikeToggle?: (isLiked: boolean) => void;
  onRepostToggle?: (isReposted: boolean) => void;
  onReply?: () => void;
  onShare?: () => void;
  className?: string;
}

export const PostCard: React.FC<PostCardProps> = ({
  id,
  author,
  content,
  timestamp,
  rawTimestamp,
  initialLikes = 0,
  initialLiked = false,
  initialReposts = 0,
  initialReposted = false,
  initialReplies = 0,
  onLikeToggle,
  onRepostToggle,
  onReply,
  onShare,
  className = "",
}) => {
  const [isLiked, setIsLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialLikes);

  const [isReposted, setIsReposted] = useState(initialReposted);
  const [repostCount, setRepostCount] = useState(initialReposts);

  const handleLike = () => {
    const nextState = !isLiked;
    setIsLiked(nextState);
    setLikeCount((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));
    onLikeToggle?.(nextState);
  };

  const handleRepost = () => {
    const nextState = !isReposted;
    setIsReposted(nextState);
    setRepostCount((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));
    onRepostToggle?.(nextState);
  };

  return (
    <article
      id={id !== undefined ? `post-${id}` : undefined}
      aria-label={`Post by ${author.name}`}
      className={`bg-surface hover:bg-surface-hover/80 border border-border rounded-2xl p-4 md:p-5 transition-colors duration-150 flex flex-col gap-3 group ${className}`}
    >
      {/* Header: Author Info */}
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="w-10 h-10 rounded-full bg-accent/15 border border-border flex items-center justify-center shrink-0 overflow-hidden font-heading font-bold text-accent text-sm select-none">
          {author.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={author.avatarUrl}
              alt={author.name}
              className="w-full h-full object-cover"
            />
          ) : (
            author.name.slice(0, 2).toUpperCase()
          )}
        </div>

        {/* Name, Handle & Timestamp */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
          <span className="font-heading font-bold text-text text-[15px] md:text-[16px] truncate">
            {author.name}
          </span>
          <div className="flex items-center gap-1.5 text-text-muted text-[14px] font-body truncate">
            <span>@{author.handle}</span>
            <span aria-hidden="true" className="select-none">·</span>
            <time
              dateTime={rawTimestamp || timestamp}
              className="tabular-nums hover:underline cursor-pointer"
            >
              {timestamp}
            </time>
          </div>
        </div>
      </div>

      {/* Post Content */}
      <div className="font-body text-text text-[15px] md:text-[16px] leading-relaxed whitespace-pre-line break-words pl-0 sm:pl-1">
        {content}
      </div>

      {/* Action Row */}
      <div className="flex items-center justify-between border-t border-border/60 pt-2 -mx-1 text-text-muted font-body">
        {/* Reply Action */}
        <button
          type="button"
          onClick={onReply}
          aria-label={`Reply to post, ${initialReplies} replies`}
          className="flex items-center gap-2 px-3 py-2 rounded-xl min-h-[44px] min-w-[44px] hover:text-accent hover:bg-surface-hover text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer"
        >
          <ChatBubbleIcon className="w-[18px] h-[18px]" />
          <span className="tabular-nums font-medium">{initialReplies}</span>
        </button>

        {/* Repost Action */}
        <button
          type="button"
          onClick={handleRepost}
          aria-pressed={isReposted}
          aria-label={
            isReposted
              ? `Undo repost (${repostCount} reposts)`
              : `Repost (${repostCount} reposts)`
          }
          className={`flex items-center gap-2 px-3 py-2 rounded-xl min-h-[44px] min-w-[44px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer ${
            isReposted
              ? "text-accent font-semibold"
              : "hover:text-accent hover:bg-surface-hover"
          }`}
        >
          <RepostIcon className={`w-[18px] h-[18px] ${isReposted ? "stroke-[2.5]" : ""}`} />
          <span className="tabular-nums font-medium">{repostCount}</span>
        </button>

        {/* Like Action */}
        <button
          type="button"
          onClick={handleLike}
          aria-pressed={isLiked}
          aria-label={
            isLiked
              ? `Unlike post (${likeCount} likes)`
              : `Like post (${likeCount} likes)`
          }
          className={`flex items-center gap-2 px-3 py-2 rounded-xl min-h-[44px] min-w-[44px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-like focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer ${
            isLiked
              ? "text-like font-semibold"
              : "hover:text-like hover:bg-surface-hover"
          }`}
        >
          <HeartIcon
            filled={isLiked}
            className={`w-[18px] h-[18px] transition-transform ${
              isLiked ? "scale-110" : "scale-100"
            }`}
          />
          <span className="tabular-nums font-medium">{likeCount}</span>
        </button>

        {/* Share Action */}
        <button
          type="button"
          onClick={onShare}
          aria-label="Share post"
          className="flex items-center justify-center p-2 rounded-xl min-h-[44px] min-w-[44px] hover:text-accent hover:bg-surface-hover text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer"
        >
          <ShareIcon className="w-[18px] h-[18px]" />
        </button>
      </div>
    </article>
  );
};
