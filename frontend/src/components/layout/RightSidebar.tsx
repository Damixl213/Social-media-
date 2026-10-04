"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  SearchIcon,
  SparklesIcon,
  TrendingUpIcon,
  ShieldCheckIcon,
  DiamondIcon,
  CheckCircleIcon,
} from "@/components/icons/Icons";

export const RightSidebar: React.FC = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    posts: any[];
    users: any[];
    hashtags: any[];
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Quick Fact Check input
  const [quickClaim, setQuickClaim] = useState("");

  // Suggested users
  const [suggestedUsers, setSuggestedUsers] = useState<any[]>([]);
  const [trendingTags, setTrendingTags] = useState<{ id: number; name: string }[]>([
    { id: 1, name: "ArtificialIntelligence" },
    { id: 2, name: "TechNews" },
    { id: 3, name: "FactCheck" },
    { id: 4, name: "NextJS16" },
    { id: 5, name: "NigeriaTech" },
  ]);
  const [followingMap, setFollowingMap] = useState<Record<number, boolean>>({});

  useEffect(() => {
    // Fetch initial suggestions
    api.get<any[]>('/posts/search/users/?q=a').then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        const filtered = res.data.filter((u: any) => u.id !== user?.id).slice(0, 4);
        setSuggestedUsers(filtered);
        const map: Record<number, boolean> = {};
        filtered.forEach((u: any) => {
          map[u.id] = !!u.is_following;
        });
        setFollowingMap((prev) => ({ ...map, ...prev }));
      }
    });

    // Fetch popular hashtags
    api.get('/posts/search/hashtags/?q=a').then((res) => {
      if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
        setTrendingTags(res.data.slice(0, 5));
      }
    });
  }, [user]);

  // Search debounce
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(() => {
      api.get(`/posts/search/?q=${encodeURIComponent(searchQuery.trim())}`).then((res) => {
        setIsSearching(false);
        if (res.ok && res.data) {
          setSearchResults(res.data);
          if (Array.isArray(res.data.users)) {
            const map: Record<number, boolean> = {};
            res.data.users.forEach((u: any) => {
              map[u.id] = !!u.is_following;
            });
            setFollowingMap((prev) => ({ ...map, ...prev }));
          }
          setShowDropdown(true);
        }
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleFollowToggle = async (userId: number) => {
    const isCurrentlyFollowing = !!followingMap[userId];
    setFollowingMap((prev) => ({ ...prev, [userId]: !isCurrentlyFollowing }));

    const res = await api.post<{ is_following: boolean; followers_count: number }>(`/users/follow/${userId}/`);
    if (res.ok && res.data && typeof res.data.is_following === "boolean") {
      setFollowingMap((prev) => ({ ...prev, [userId]: res.data.is_following }));
      setSuggestedUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, total_followers: res.data.followers_count ?? u.total_followers }
            : u
        )
      );
    } else if (!res.ok) {
      // Revert on failure
      setFollowingMap((prev) => ({ ...prev, [userId]: isCurrentlyFollowing }));
    }
  };

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickClaim.trim()) return;
    router.push(`/fact-check?claim=${encodeURIComponent(quickClaim.trim())}`);
  };

  return (
    <aside className="sticky top-0 h-screen w-80 xl:w-96 flex flex-col gap-5 py-6 px-4 overflow-y-auto hidden lg:flex select-none">
      {/* Universal Search Bar */}
      <div className="relative">
        <div className="flex items-center gap-3 px-4 py-3 bg-white/5 border border-white/10 rounded-2xl focus-within:border-cyan-400 focus-within:bg-white/10 transition-all">
          <SearchIcon className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setShowDropdown(true)}
            placeholder="Search posts, #tags, people..."
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
          {isSearching && (
            <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin shrink-0" />
          )}
        </div>

        {/* Search Results Dropdown */}
        {showDropdown && searchResults && (
          <div className="absolute top-full left-0 right-0 mt-2 glass-panel rounded-2xl p-3 shadow-2xl z-50 flex flex-col gap-3 max-h-96 overflow-y-auto animate-fade-in border border-white/10">
            {/* Users */}
            {searchResults.users?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 px-2 mb-1.5">People</p>
                <div className="flex flex-col gap-1">
                  {searchResults.users.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.username}`}
                      onClick={() => setShowDropdown(false)}
                      className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/10 transition"
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs">
                        {u.profile_picture ? (
                          <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                        ) : (
                          u.username.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white truncate">@{u.username}</p>
                        {u.bio && <p className="text-[11px] text-slate-400 truncate">{u.bio}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Hashtags */}
            {searchResults.hashtags?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 px-2 mb-1.5">Hashtags</p>
                <div className="flex flex-wrap gap-1.5 px-2">
                  {searchResults.hashtags.map((h) => (
                    <Link
                      key={h.id}
                      href={`/explore?q=%23${h.name}`}
                      onClick={() => setShowDropdown(false)}
                      className="px-2.5 py-1 text-xs bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 rounded-lg transition"
                    >
                      #{h.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Posts */}
            {searchResults.posts?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 px-2 mb-1.5">Posts</p>
                <div className="flex flex-col gap-1">
                  {searchResults.posts.map((p) => (
                    <Link
                      key={p.id}
                      href={`/Post/${p.id}`}
                      onClick={() => setShowDropdown(false)}
                      className="p-2 rounded-xl hover:bg-white/10 transition block"
                    >
                      <p className="text-xs text-slate-200 line-clamp-2">{p.caption}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {!searchResults.users?.length && !searchResults.hashtags?.length && !searchResults.posts?.length && (
              <p className="text-xs text-slate-400 p-2 text-center">No results found for &quot;{searchQuery}&quot;</p>
            )}
          </div>
        )}
      </div>

      {/* AI Fact-Checker Widget */}
      <div className="glass-panel p-4 rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-950/30 via-slate-900/60 to-indigo-950/30 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white">AI Fact-Check Bot</h3>
          <span className="ml-auto text-[10px] px-2 py-0.5 font-bold uppercase bg-cyan-400/20 text-cyan-300 rounded-full border border-cyan-400/30">
            BERT AI
          </span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed mb-3">
          Paste any headline, claim, or rumor to verify accuracy with Google & BERT fact checks.
        </p>

        <form onSubmit={handleQuickVerify} className="flex gap-2">
          <input
            type="text"
            value={quickClaim}
            onChange={(e) => setQuickClaim(e.target.value)}
            placeholder="e.g. Earth is flat..."
            className="flex-1 px-3 py-2 text-xs bg-slate-950/80 border border-white/10 rounded-xl text-white outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="px-3 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl transition shrink-0"
          >
            Verify
          </button>
        </form>
      </div>

      {/* Trending Hashtags Widget */}
      <div className="glass-panel p-4 rounded-3xl border border-white/10">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUpIcon className="w-4 h-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-white">Trending Topics</h3>
        </div>

        <div className="flex flex-col gap-2.5">
          {trendingTags.map((tag, idx) => (
            <Link
              key={tag.id || idx}
              href={`/explore?q=%23${tag.name}`}
              className="flex items-center justify-between group p-1.5 rounded-xl hover:bg-white/5 transition"
            >
              <div className="flex flex-col">
                <span className="text-xs text-slate-400 font-medium">Trending in Tech</span>
                <span className="text-sm font-semibold text-white group-hover:text-cyan-400 transition-colors">
                  #{tag.name}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">#{idx + 1}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Who to Follow Widget */}
      {suggestedUsers.length > 0 && (
        <div className="glass-panel p-4 rounded-3xl border border-white/10">
          <h3 className="text-sm font-bold text-white mb-3">Who to follow</h3>
          <div className="flex flex-col gap-3">
            {suggestedUsers.map((u) => {
              const isFollowing = followingMap[u.id];
              return (
                <div key={u.id} className="flex items-center justify-between gap-2">
                  <Link href={`/profile/${u.username}`} className="flex items-center gap-2.5 min-w-0 group">
                    <div className="w-9 h-9 rounded-full bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs text-white">
                      {u.profile_picture ? (
                        <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                      ) : (
                        u.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white group-hover:text-cyan-400 transition truncate">
                        @{u.username}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {u.total_followers || 0} followers
                      </p>
                    </div>
                  </Link>

                  <button
                    onClick={() => handleFollowToggle(u.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                      isFollowing
                        ? "border border-white/20 text-slate-300 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30"
                        : "bg-white text-slate-950 hover:bg-cyan-400"
                    }`}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Premium Upgrade Banner */}
      {!user?.is_premium && (
        <div className="p-4 rounded-3xl bg-gradient-to-br from-indigo-900/60 to-purple-900/60 border border-indigo-500/30 text-white">
          <div className="flex items-center gap-2 mb-2">
            <DiamondIcon className="w-5 h-5 text-amber-400" />
            <h4 className="text-sm font-bold">Upgrade to Premium</h4>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-3">
            Get unlimited AI Fact-Check queries, priority feed boost, and creator badge for ₦2,500/month.
          </p>
          <Link
            href="/dashboard"
            className="w-full block text-center py-2 px-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs rounded-xl transition shadow-md"
          >
            Upgrade with Paystack
          </Link>
        </div>
      )}

      {/* Footer Meta */}
      <footer className="px-2 text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
        <span>&copy; 2026 LXapp Social</span>
        <Link href="/dashboard" className="hover:underline">Terms</Link>
        <Link href="/dashboard" className="hover:underline">Privacy</Link>
        <Link href="/fact-check" className="hover:underline">AI Guidelines</Link>
      </footer>
    </aside>
  );
};
