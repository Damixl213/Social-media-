"use client";

import React, { useEffect, useState, useCallback } from "react";
import PostCard, { PostType } from "./PostCard";
import CreatePost from "./CreatePost";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  SparklesIcon,
  TrendingUpIcon,
  ReelsIcon,
} from "@/components/icons/Icons";

export default function Feed() {
  const { isLoggedIn } = useAuth();
  const [activeTab, setActiveTab] = useState<"foryou" | "latest" | "reels">("foryou");
  const [posts, setPosts] = useState<PostType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      let endpoint = "/posts/feed/";
      if (activeTab === "latest" || !isLoggedIn) {
        endpoint = "/posts/";
      } else if (activeTab === "reels") {
        endpoint = "/posts/reels-feed/";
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
      } else {
        // Fallback to /posts/
        const fallbackRes = await api.get<any>("/posts/");
        if (fallbackRes.ok && fallbackRes.data) {
          const items = Array.isArray(fallbackRes.data)
            ? fallbackRes.data
            : (fallbackRes.data as any).results || [];
          setPosts(items);
        } else {
          setError(res.error || "Could not load feed.");
        }
      }
    } catch {
      setError("Failed to connect to feed server.");
    } finally {
      setLoading(false);
    }
  }, [activeTab, isLoggedIn]);

  useEffect(() => {
    loadFeed();

    const handleCustomPostCreated = () => {
      loadFeed();
    };

    window.addEventListener("postCreated", handleCustomPostCreated);
    return () => window.removeEventListener("postCreated", handleCustomPostCreated);
  }, [loadFeed]);

  const handleDeletePost = (postId: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Sticky Top Header Tabs */}
      <header className="sticky top-0 z-20 glass-header flex items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center w-full">
          <button
            onClick={() => setActiveTab("foryou")}
            className={`flex-1 py-4 text-center font-bold text-sm transition relative ${
              activeTab === "foryou" ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="flex items-center justify-center gap-1.5">
              <SparklesIcon className="w-4 h-4 text-cyan-400" />
              <span>For You</span>
            </div>
            {activeTab === "foryou" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-cyan-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab("latest")}
            className={`flex-1 py-4 text-center font-bold text-sm transition relative ${
              activeTab === "latest" ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="flex items-center justify-center gap-1.5">
              <TrendingUpIcon className="w-4 h-4 text-indigo-400" />
              <span>Latest</span>
            </div>
            {activeTab === "latest" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-indigo-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab("reels")}
            className={`flex-1 py-4 text-center font-bold text-sm transition relative ${
              activeTab === "reels" ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="flex items-center justify-center gap-1.5">
              <ReelsIcon className="w-4 h-4 text-purple-400" />
              <span>Reels</span>
            </div>
            {activeTab === "reels" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-purple-400 rounded-full" />
            )}
          </button>
        </div>
      </header>

      {/* Inline Post Composer */}
      {isLoggedIn && <CreatePost onCreated={loadFeed} />}

      {/* Feed Content */}
      <div className="flex flex-col flex-1">
        {loading ? (
          <div className="flex flex-col divide-y divide-white/10">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="p-4 flex gap-3 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3.5 bg-slate-800 rounded w-1/4" />
                  <div className="h-4 bg-slate-800 rounded w-3/4" />
                  <div className="h-4 bg-slate-800 rounded w-1/2" />
                  <div className="h-40 bg-slate-800/60 rounded-2xl w-full mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center flex flex-col items-center justify-center gap-3">
            <p className="text-sm text-red-400">{error}</p>
            <button
              onClick={loadFeed}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold"
            >
              Try Again
            </button>
          </div>
        ) : posts.length > 0 ? (
          <div className="flex flex-col">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDeleted={handleDeletePost}
                onUpdated={() => loadFeed()}
              />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3 text-slate-400">
            <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-cyan-400 mb-1">
              <SparklesIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">No posts to display yet</h3>
            <p className="text-xs text-slate-500 max-w-xs">
              Be the first to share a thought, upload a reel, or follow creators to populate your feed!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}