"use client";

import React, { useEffect, useState, useCallback } from "react";
import PostCard, { PostType } from "./PostCard";
import CreatePost from "./CreatePost";
import { api } from "@/lib/api";
import { clientCache } from "@/lib/cache";
import { useAuth } from "@/context/AuthContext";
import {
  SparklesIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  TrendingUpIcon,
} from "@/components/icons/Icons";

export default function Feed() {
  const { isLoggedIn } = useAuth();
  const [activeTab, setActiveTab] = useState<"foryou" | "following" | "verified" | "disputed">("foryou");
  const [posts, setPosts] = useState<PostType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const cacheKey = `feed_${activeTab}_${isLoggedIn ? "auth" : "anon"}`;

  const loadFeed = useCallback(async (isSilent = false) => {
    // Check client-side cache first ("cache catching" for instant load)
    const cached = clientCache.get<PostType[]>(cacheKey);
    if (cached && cached.length > 0) {
      setPosts(cached);
      setLoading(false);
      isSilent = true;
    } else if (!isSilent) {
      setLoading(true);
    }
    setError("");

    try {
      let endpoint = "/posts/feed/";
      if (!isLoggedIn || activeTab === "foryou") {
        endpoint = "/posts/";
      } else if (activeTab === "following") {
        endpoint = "/posts/feed/";
      }

      const res = await api.get<{ results?: PostType[] } | PostType[]>(endpoint);
      if (res.ok && res.data) {
        let items: PostType[] = [];
        if (Array.isArray(res.data)) {
          items = res.data;
        } else if (res.data && Array.isArray((res.data as any).results)) {
          items = (res.data as any).results;
        }
        setPosts(items);
        clientCache.set(cacheKey, items, 3 * 60 * 1000); // 3-minute freshness
      } else {
        // Fallback to /posts/
        const fallbackRes = await api.get<any>("/posts/");
        if (fallbackRes.ok && fallbackRes.data) {
          const items = Array.isArray(fallbackRes.data)
            ? fallbackRes.data
            : (fallbackRes.data as any).results || [];
          setPosts(items);
          clientCache.set(cacheKey, items, 3 * 60 * 1000);
        } else if (!cached) {
          setError(res.error || "Could not load feed.");
        }
      }
    } catch {
      if (!cached) {
        setError("Failed to connect to feed server.");
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, isLoggedIn, cacheKey]);

  useEffect(() => {
    loadFeed();

    const handleCustomPostCreated = () => {
      clientCache.invalidateByPrefix("feed_");
      loadFeed();
    };

    window.addEventListener("postCreated", handleCustomPostCreated);
    return () => window.removeEventListener("postCreated", handleCustomPostCreated);
  }, [loadFeed]);

  const handleDeletePost = (postId: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  // Filter posts based on active Stitch tab
  const displayedPosts = posts.filter((post) => {
    if (activeTab === "verified") {
      return (post.credibility_score !== undefined && post.credibility_score >= 0.7) || !post.is_fake_news;
    }
    if (activeTab === "disputed") {
      return post.is_fake_news === true;
    }
    return true;
  });

  return (
    <div className="flex flex-col min-h-screen font-body bg-bg text-text">
      {/* Stitch Top Header & Tabs Bar */}
      <header className="sticky top-0 z-20 bg-bg/90 backdrop-blur-md flex flex-col border-b border-border transition-colors duration-150">
        {/* Top Trust Pill & Live Indicator Status Sub-bar */}
        <div className="px-4 py-2 flex items-center justify-between border-b border-border/40 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container text-verified font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-verified animate-pulse" />
            <SparklesIcon className="w-3 h-3 text-verified" />
            <span className="text-[11px] font-semibold">Live Neural Feed</span>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-semibold tabular-nums">
            <ShieldCheckIcon className="w-3 h-3 text-accent" />
            <span>99.4% AI Trust Index</span>
          </div>
        </div>

        {/* 4 Segmented Stitch Tabs: For You, Following, Verified Research, Disputed Claims */}
        <div className="flex items-center w-full overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab("foryou")}
            className={`flex-1 min-w-[90px] py-3 text-center text-xs sm:text-sm font-heading font-semibold transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "foryou" ? "text-accent" : "text-text-muted hover:text-text"
            }`}
          >
            <span>For You</span>
            {activeTab === "foryou" && (
              <span className="absolute bottom-0 inset-x-4 h-0.5 bg-accent rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("following")}
            className={`flex-1 min-w-[90px] py-3 text-center text-xs sm:text-sm font-heading font-semibold transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "following" ? "text-accent" : "text-text-muted hover:text-text"
            }`}
          >
            <span>Following</span>
            {activeTab === "following" && (
              <span className="absolute bottom-0 inset-x-4 h-0.5 bg-accent rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("verified")}
            className={`flex-1 min-w-[120px] py-3 text-center text-xs sm:text-sm font-heading font-semibold transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "verified" ? "text-verified" : "text-text-muted hover:text-text"
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-verified" />
              <span>Verified Research</span>
            </div>
            {activeTab === "verified" && (
              <span className="absolute bottom-0 inset-x-4 h-0.5 bg-verified rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("disputed")}
            className={`flex-1 min-w-[120px] py-3 text-center text-xs sm:text-sm font-heading font-semibold transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "disputed" ? "text-like" : "text-text-muted hover:text-text"
            }`}
          >
            <div className="flex items-center justify-center gap-1">
              <AlertCircleIcon className="w-3.5 h-3.5 text-like" />
              <span>Disputed Claims</span>
            </div>
            {activeTab === "disputed" && (
              <span className="absolute bottom-0 inset-x-4 h-0.5 bg-like rounded-full" />
            )}
          </button>
        </div>
      </header>

      {/* Inline Post Composer */}
      {isLoggedIn && <CreatePost onCreated={loadFeed} />}

      {/* Feed Content */}
      <div className="flex flex-col flex-1">
        {loading ? (
          <div className="flex flex-col divide-y divide-border">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="p-4 flex gap-3 animate-pulse bg-surface">
                <div className="w-10 h-10 rounded-full bg-surface-container shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3.5 bg-surface-container rounded w-1/4" />
                  <div className="h-4 bg-surface-container rounded w-3/4" />
                  <div className="h-4 bg-surface-container rounded w-1/2" />
                  <div className="h-40 bg-surface-container/60 rounded-2xl w-full mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center flex flex-col items-center justify-center gap-3">
            <p className="text-sm text-like font-medium">{error}</p>
            <button
              type="button"
              onClick={() => loadFeed()}
              className="px-4 py-2 bg-surface hover:bg-surface-hover text-text border border-border rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
            >
              Try Again
            </button>
          </div>
        ) : displayedPosts.length > 0 ? (
          <div className="flex flex-col">
            {displayedPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDeleted={handleDeletePost}
                onUpdated={() => loadFeed()}
              />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3 text-text-muted">
            <div className="w-12 h-12 rounded-2xl bg-surface border border-border flex items-center justify-center text-accent mb-1">
              <SparklesIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-text font-heading">
              {activeTab === "disputed"
                ? "No disputed claims in your network"
                : activeTab === "verified"
                ? "No verified research posts found"
                : "No posts to display yet"}
            </h3>
            <p className="text-xs text-text-muted max-w-xs font-body">
              {activeTab === "disputed"
                ? "All recent claims in your timeline have verified credibility scores."
                : "Be the first to share research findings, upload analysis, or verify claims!"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}