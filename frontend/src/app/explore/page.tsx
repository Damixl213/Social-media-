"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import PostCard, { PostType } from "@/components/PostCard";
import { api } from "@/lib/api";
import {
  SearchIcon,
  TrendingUpIcon,
  SparklesIcon,
  UserIcon,
} from "@/components/icons/Icons";

function ExploreContent() {
  const searchParams = useSearchParams();
  const queryParam = searchParams.get("q") || "";

  const [query, setQuery] = useState(queryParam);
  const [activeTab, setActiveTab] = useState<"all" | "posts" | "people" | "hashtags">("all");
  const [results, setResults] = useState<{
    posts: PostType[];
    users: any[];
    hashtags: any[];
  }>({ posts: [], users: [], hashtags: [] });
  const [loading, setLoading] = useState(false);
  const [followingMap, setFollowingMap] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (queryParam) {
      setQuery(queryParam);
      handleSearch(queryParam);
    }
  }, [queryParam]);

  const handleSearch = async (searchTerm: string) => {
    if (!searchTerm.trim() || searchTerm.trim().length < 1) return;
    setLoading(true);

    const clean = searchTerm.startsWith("#") ? searchTerm.slice(1) : searchTerm;
    const res = await api.get(`/posts/search/?q=${encodeURIComponent(clean)}`);
    setLoading(false);

    if (res.ok && res.data) {
      const usersList = res.data.users || [];
      setResults({
        posts: res.data.posts || [],
        users: usersList,
        hashtags: res.data.hashtags || [],
      });
      const map: Record<number, boolean> = {};
      usersList.forEach((u: any) => {
        map[u.id] = !!u.is_following;
      });
      setFollowingMap((prev) => ({ ...map, ...prev }));
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  const handleFollow = async (userId: number) => {
    const isCurrentlyFollowing = !!followingMap[userId];
    setFollowingMap((prev) => ({ ...prev, [userId]: !isCurrentlyFollowing }));

    const res = await api.post<{ is_following: boolean; followers_count: number }>(`/users/follow/${userId}/`);
    if (res.ok && res.data && typeof res.data.is_following === "boolean") {
      setFollowingMap((prev) => ({ ...prev, [userId]: res.data.is_following }));
    } else if (!res.ok) {
      setFollowingMap((prev) => ({ ...prev, [userId]: isCurrentlyFollowing }));
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header Search Box */}
      <header className="sticky top-0 z-20 glass-header p-4 border-b border-white/10">
        <form onSubmit={onSubmit} className="flex items-center gap-3 px-4 py-2.5 bg-white/5 border border-white/10 rounded-2xl focus-within:border-cyan-400 focus-within:bg-white/10 transition">
          <SearchIcon className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keyword, #hashtag, or username..."
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
          {loading && (
            <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin shrink-0" />
          )}
        </form>

        {/* Tabs */}
        <div className="flex items-center gap-2 mt-3 overflow-x-auto pb-1">
          {(["all", "posts", "people", "hashtags"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold capitalize transition shrink-0 ${
                activeTab === tab
                  ? "bg-cyan-500 text-slate-950 shadow-md"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      {/* Results Content */}
      <div className="flex flex-col flex-1 p-4">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : query ? (
          <div className="flex flex-col gap-6">
            {/* People Tab / Section */}
            {(activeTab === "all" || activeTab === "people") && results.users.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">People</h3>
                <div className="grid gap-2">
                  {results.users.map((u) => (
                    <div
                      key={u.id}
                      className="glass-panel p-3 rounded-2xl flex items-center justify-between gap-3 border border-white/5"
                    >
                      <Link href={`/profile/${u.username}`} className="flex items-center gap-3 min-w-0 group">
                        <div className="w-10 h-10 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm">
                          {u.profile_picture ? (
                            <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                          ) : (
                            u.username.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-white group-hover:text-cyan-400 transition truncate">
                            @{u.username}
                          </p>
                          {u.bio && <p className="text-xs text-slate-400 line-clamp-1">{u.bio}</p>}
                        </div>
                      </Link>

                      <button
                        onClick={() => handleFollow(u.id)}
                        className={`px-4 py-1.5 rounded-xl text-xs font-bold transition shrink-0 ${
                          followingMap[u.id]
                            ? "border border-white/20 text-slate-300 hover:bg-red-500/10 hover:text-red-400"
                            : "bg-white text-slate-950 hover:bg-cyan-400"
                        }`}
                      >
                        {followingMap[u.id] ? "Following" : "Follow"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hashtags Tab / Section */}
            {(activeTab === "all" || activeTab === "hashtags") && results.hashtags.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Hashtags</h3>
                <div className="flex flex-wrap gap-2">
                  {results.hashtags.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => {
                        setQuery(`#${h.name}`);
                        handleSearch(h.name);
                      }}
                      className="px-3.5 py-1.5 bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-xl text-sm font-semibold transition"
                    >
                      #{h.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Posts Tab / Section */}
            {(activeTab === "all" || activeTab === "posts") && (
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Posts</h3>
                {results.posts.length > 0 ? (
                  <div className="flex flex-col -mx-4">
                    {results.posts.map((post) => (
                      <PostCard key={post.id} post={post} />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No matching posts found.</p>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Default Explore Highlights */
          <div className="flex flex-col gap-6">
            <div className="p-6 rounded-3xl bg-gradient-to-br from-cyan-950/60 via-slate-900 to-indigo-950/60 border border-white/10">
              <div className="flex items-center gap-2 text-cyan-400 mb-2">
                <SparklesIcon className="w-5 h-5" />
                <h2 className="text-base font-bold text-white">Explore Verified Trends</h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Discover trending topics, breaking discussions, and verified creators across the platform.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Popular Tags</h3>
              <div className="flex flex-wrap gap-2">
                {["ArtificialIntelligence", "TechTrends", "FactCheck", "Nigeria", "OpenSource", "Web3"].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => {
                      setQuery(`#${tag}`);
                      handleSearch(tag);
                    }}
                    className="px-4 py-2 bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-2xl text-sm font-semibold transition"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <AppLayout>
      <Suspense fallback={<div className="p-8 text-center">Loading search...</div>}>
        <ExploreContent />
      </Suspense>
    </AppLayout>
  );
}
