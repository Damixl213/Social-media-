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
  DiamondIcon,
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
    <aside className="sticky top-0 h-screen w-80 xl:w-96 flex flex-col gap-5 py-6 px-4 overflow-y-auto hidden lg:flex select-none font-body">
      {/* Universal Search Bar */}
      <div className="relative">
        <div className="flex items-center gap-3 px-4 py-3 bg-surface border border-border-input rounded-2xl focus-within:border-accent focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-1 focus-within:ring-offset-bg transition-all">
          <SearchIcon className="w-5 h-5 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setShowDropdown(true)}
            placeholder="Search posts, #tags, people..."
            className="w-full bg-transparent text-[16px] text-text placeholder:text-text-muted outline-none"
          />
          {isSearching && (
            <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0" />
          )}
        </div>

        {/* Search Results Dropdown */}
        {showDropdown && searchResults && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-surface rounded-2xl p-3 shadow-2xl z-50 flex flex-col gap-3 max-h-96 overflow-y-auto animate-fade-in border border-border">
            {/* Users */}
            {searchResults.users?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-accent px-2 mb-1.5 font-heading">People</p>
                <div className="flex flex-col gap-1">
                  {searchResults.users.map((u) => (
                    <Link
                      key={u.id}
                      href={`/profile/${u.username}`}
                      onClick={() => setShowDropdown(false)}
                      className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-surface-hover transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-accent/15 overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs text-accent">
                        {u.profile_picture ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                        ) : (
                          u.username.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-text truncate">@{u.username}</p>
                        {u.bio && <p className="text-[11px] text-text-muted truncate">{u.bio}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Hashtags */}
            {searchResults.hashtags?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-accent px-2 mb-1.5 font-heading">Hashtags</p>
                <div className="flex flex-wrap gap-1.5 px-2">
                  {searchResults.hashtags.map((h) => (
                    <Link
                      key={h.id}
                      href={`/explore?q=%23${h.name}`}
                      onClick={() => setShowDropdown(false)}
                      className="px-2.5 py-1 text-xs bg-surface-hover hover:bg-accent/15 text-accent border border-border rounded-lg transition-colors"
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-accent px-2 mb-1.5 font-heading">Posts</p>
                <div className="flex flex-col gap-1">
                  {searchResults.posts.map((p) => (
                    <Link
                      key={p.id}
                      href={`/Post/${p.id}`}
                      onClick={() => setShowDropdown(false)}
                      className="p-2 rounded-xl hover:bg-surface-hover transition-colors block"
                    >
                      <p className="text-xs text-text line-clamp-2">{p.caption}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {!searchResults.users?.length && !searchResults.hashtags?.length && !searchResults.posts?.length && (
              <p className="text-xs text-text-muted p-2 text-center">No results found for &quot;{searchQuery}&quot;</p>
            )}
          </div>
        )}
      </div>

      {/* AI Fact-Checker Widget */}
      <div className="bg-surface p-4 rounded-3xl border border-border relative overflow-hidden">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-text font-heading">AI Fact-Check Bot</h3>
          <span className="ml-auto text-[10px] px-2 py-0.5 font-bold uppercase bg-accent/10 text-accent rounded-full border border-accent/20">
            BERT AI
          </span>
        </div>
        <p className="text-xs text-text-muted leading-relaxed mb-3">
          Paste any headline, claim, or rumor to verify accuracy with Google & BERT fact checks.
        </p>

        <form onSubmit={handleQuickVerify} className="flex gap-2">
          <input
            type="text"
            value={quickClaim}
            onChange={(e) => setQuickClaim(e.target.value)}
            placeholder="e.g. Earth is flat..."
            className="flex-1 px-3 py-2 text-[16px] md:text-xs bg-bg border border-border-input rounded-xl text-text outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="px-3 py-2 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-xl transition-colors shrink-0 cursor-pointer min-h-[44px]"
          >
            Verify
          </button>
        </form>
      </div>

      {/* Trending Hashtags Widget */}
      <div className="bg-surface p-4 rounded-3xl border border-border">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUpIcon className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-bold text-text font-heading">Trending Topics</h3>
        </div>

        <div className="flex flex-col gap-2.5">
          {trendingTags.map((tag, idx) => (
            <Link
              key={tag.id || idx}
              href={`/explore?q=%23${tag.name}`}
              className="flex items-center justify-between group p-1.5 rounded-xl hover:bg-surface-hover transition-colors"
            >
              <div className="flex flex-col">
                <span className="text-xs text-text-muted font-medium">Trending in Tech</span>
                <span className="text-sm font-semibold text-text group-hover:text-accent transition-colors">
                  #{tag.name}
                </span>
              </div>
              <span className="text-[11px] text-text-muted font-mono tabular-nums">#{idx + 1}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Who to Follow Widget */}
      {suggestedUsers.length > 0 && (
        <div className="bg-surface p-4 rounded-3xl border border-border">
          <h3 className="text-sm font-bold text-text font-heading mb-3">Who to follow</h3>
          <div className="flex flex-col gap-3">
            {suggestedUsers.map((u) => {
              const isFollowing = followingMap[u.id];
              return (
                <div key={u.id} className="flex items-center justify-between gap-2">
                  <Link href={`/profile/${u.username}`} className="flex items-center gap-2.5 min-w-0 group">
                    <div className="w-9 h-9 rounded-full bg-accent/15 overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs text-accent">
                      {u.profile_picture ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                      ) : (
                        u.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text group-hover:text-accent transition-colors truncate">
                        @{u.username}
                      </p>
                      <p className="text-[11px] text-text-muted truncate tabular-nums">
                        {u.total_followers || 0} followers
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleFollowToggle(u.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer min-h-[36px] ${
                      isFollowing
                        ? "border border-border text-text-muted hover:bg-like/10 hover:text-like hover:border-like/30"
                        : "bg-accent text-on-accent hover:bg-accent-hover"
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

      {/* Footer Meta */}
      <footer className="px-2 text-[11px] text-text-muted flex flex-wrap gap-x-3 gap-y-1">
        <span>&copy; 2026 LXAPP Social</span>
        <Link href="/dashboard" className="hover:underline">Terms</Link>
        <Link href="/dashboard" className="hover:underline">Privacy</Link>
        <Link href="/fact-check" className="hover:underline">AI Guidelines</Link>
        <Link href="/design-system" className="hover:underline text-accent">Design System</Link>
      </footer>
    </aside>
  );
};
