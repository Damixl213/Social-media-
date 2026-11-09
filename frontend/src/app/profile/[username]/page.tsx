"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import PostCard, { PostType } from "@/components/PostCard";
import { api, postForm } from "@/lib/api";
import { clientCache } from "@/lib/cache";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import {
  UserIcon,
  SparklesIcon,
  SettingsIcon,
  XIcon,
} from "@/components/icons/Icons";

interface ProfileDetail {
  id: number;
  username: string;
  first_name?: string;
  last_name?: string;
  bio?: string;
  profile_picture?: string | null;
  followers_count: number;
  following_count: number;
  is_following: boolean;
  is_private?: boolean;
  can_view_content?: boolean;
  is_me?: boolean;
  posts_count: number;
  posts: PostType[];
  date_joined?: string;
}

export default function ProfilePage() {
  const params = useParams() as { username: string };
  const username = params?.username;
  const router = useRouter();
  const { user: currentUser, refreshUser } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();

  const [profile, setProfile] = useState<ProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"posts" | "reels">("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);
  const [privacyLoading, setPrivacyLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Modals
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Edit fields
  const [editBio, setEditBio] = useState("");
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  useEffect(() => {
    if (!username) return;

    const cacheKey = `profile_${username}`;
    const cached = clientCache.get<ProfileDetail>(cacheKey);
    if (cached) {
      setProfile(cached);
      setIsFollowing(cached.is_following);
      setFollowersCount(cached.followers_count);
      setIsPrivate(!!cached.is_private);
      setEditBio(cached.bio || "");
      setEditFirstName(cached.first_name || "");
      setEditLastName(cached.last_name || "");
      setLoading(false);
    } else {
      setLoading(true);
    }

    api.get<ProfileDetail>(`/users/profile/${username}/`).then((res) => {
      setLoading(false);
      if (res.ok && res.data) {
        setProfile(res.data);
        clientCache.set(cacheKey, res.data, 3 * 60 * 1000);
        setIsFollowing(res.data.is_following);
        setFollowersCount(res.data.followers_count);
        setIsPrivate(!!res.data.is_private);
        setEditBio(res.data.bio || "");
        setEditFirstName(res.data.first_name || "");
        setEditLastName(res.data.last_name || "");
      }
    });
  }, [username]);

  const handleFollowToggle = async () => {
    if (!profile) return;
    const next = !isFollowing;
    setIsFollowing(next);
    setFollowersCount((c) => (next ? c + 1 : Math.max(0, c - 1)));

    const res = await api.post<{ is_following: boolean; followers_count: number }>(`/users/follow/${profile.id}/`);
    if (res.ok && res.data && typeof res.data.is_following === "boolean") {
      setIsFollowing(res.data.is_following);
      if (typeof res.data.followers_count === "number") {
        setFollowersCount(res.data.followers_count);
      }
    } else if (!res.ok) {
      setIsFollowing(!next);
      setFollowersCount((c) => (!next ? c + 1 : Math.max(0, c - 1)));
    }

    const refreshed = await api.get<ProfileDetail>(`/users/profile/${username}/`);
    if (refreshed.ok && refreshed.data) {
      setProfile(refreshed.data);
      setIsFollowing(refreshed.data.is_following);
      setFollowersCount(refreshed.data.followers_count);
    }
  };

  const handleTogglePrivacy = async () => {
    setPrivacyLoading(true);
    const res = await api.post<{ is_private: boolean; message: string }>("/users/profile/toggle-privacy/");
    setPrivacyLoading(false);

    if (res.ok && res.data) {
      setIsPrivate(res.data.is_private);
      if (profile) {
        setProfile({ ...profile, is_private: res.data.is_private });
      }
      showToast(res.data.message);
    } else {
      showToast("Could not update privacy.");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);

    const formData = new FormData();
    formData.append("bio", editBio);
    formData.append("first_name", editFirstName);
    formData.append("last_name", editLastName);
    if (editFile) formData.append("profile_picture", editFile);

    const res = await postForm("/users/profile/update/", formData, true);
    setSavingProfile(false);

    if (res.ok) {
      setIsEditOpen(false);
      refreshUser();
      if (profile) {
        setProfile({
          ...profile,
          bio: editBio,
          first_name: editFirstName,
          last_name: editLastName,
          profile_picture: res.data?.profile_picture || profile.profile_picture,
        });
      }
      showToast("Profile updated!");
    }
  };

  const isMe = currentUser?.username === username || currentUser?.id === profile?.id;
  const canViewContent = isMe || !isPrivate || isFollowing;

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout>
        <div className="p-12 text-center text-text-muted font-body">
          <UserIcon className="w-12 h-12 text-text-muted mx-auto mb-2 opacity-50" />
          <h2 className="text-lg font-bold text-text font-heading">Profile not found</h2>
          <p className="text-xs text-text-muted mt-1">This user account does not exist or has been deleted.</p>
        </div>
      </AppLayout>
    );
  }

  const displayedPosts = (profile.posts || []).filter((p) =>
    activeTab === "reels" ? p.post_type === "reel" : true
  );

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen relative font-body bg-bg text-text">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-4 right-4 z-50 px-4 py-2 bg-accent text-on-accent font-bold text-xs rounded-2xl shadow-2xl animate-fade-in">
            {toastMessage}
          </div>
        )}

        {/* Banner Cover with Cybernetic Pattern */}
        <div className="relative w-full h-[140px] sm:h-[180px] overflow-hidden bg-gradient-to-r from-accent/25 via-surface-container to-accent/15 border-b border-border">
          <div className="absolute inset-0 opacity-20 mix-blend-overlay">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid-pattern" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.75" className="text-accent" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid-pattern)" />
            </svg>
          </div>
          <div className="absolute -right-12 -top-10 w-44 h-44 rounded-full bg-accent/20 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-8 w-36 h-36 rounded-full bg-verified/20 blur-xl pointer-events-none" />
        </div>

        {/* Profile Info Header */}
        <div className="px-5 pb-5 border-b border-border relative">
          {/* Avatar & Actions Row */}
          <div className="flex items-end justify-between -mt-14 sm:-mt-16 mb-4">
            <div className="relative">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full ring-4 ring-bg bg-surface border border-border overflow-hidden shrink-0 flex items-center justify-center font-heading font-bold text-accent text-2xl shadow-xl">
                {profile.profile_picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.profile_picture} alt={profile.username} className="w-full h-full object-cover" />
                ) : (
                  profile.username.slice(0, 2).toUpperCase()
                )}
              </div>
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-verified border-2 border-surface shadow-xs" title="Online & Verified" />
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              {isMe ? (
                <>
                  {/* Account Privacy Switch */}
                  <button
                    type="button"
                    onClick={handleTogglePrivacy}
                    disabled={privacyLoading}
                    className={`px-3.5 py-2 rounded-2xl font-bold text-xs transition border flex items-center gap-1.5 cursor-pointer min-h-[44px] ${
                      isPrivate
                        ? "bg-accent/10 border-accent/30 text-accent hover:bg-accent/20"
                        : "bg-surface border-border text-text-muted hover:text-text hover:bg-surface-hover"
                    }`}
                    title="Toggle public or private account"
                  >
                    <span>{isPrivate ? "🔒 Private" : "🌐 Public"}</span>
                  </button>

                  {/* Profile Settings (Theme Toggle & Preferences) */}
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="px-4 py-2 rounded-2xl border border-border bg-surface hover:bg-surface-hover text-text font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer min-h-[44px]"
                    title="Profile & Theme Settings"
                  >
                    <SettingsIcon className="w-4 h-4 text-accent" />
                    <span>Settings</span>
                  </button>

                  {/* Edit Profile */}
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="px-5 py-2 rounded-2xl border border-border bg-accent text-on-accent hover:bg-accent-hover font-bold text-xs transition-colors cursor-pointer min-h-[44px]"
                  >
                    Edit Profile
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleFollowToggle}
                  className={`px-6 py-2 rounded-2xl font-bold text-xs transition cursor-pointer min-h-[44px] ${
                    isFollowing
                      ? "border border-border text-text-muted hover:bg-like/10 hover:text-like hover:border-like/30"
                      : "bg-accent text-on-accent hover:bg-accent-hover"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow"}
                </button>
              )}
            </div>
          </div>

          {/* User Names & Bio */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-text font-heading">
                {profile.first_name ? `${profile.first_name} ${profile.last_name || ""}`.trim() : profile.username}
              </h1>
              {/* Verified AI Researcher Badge */}
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/15 text-accent text-xs font-semibold"
                title="Verified AI Creator"
              >
                <SparklesIcon className="w-3.5 h-3.5 text-accent" />
                <span className="text-[11px]">VERIFIED</span>
              </span>
              {isPrivate && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 font-semibold" title="Private Account">
                  🔒 Private
                </span>
              )}
              {isMe && currentUser?.is_premium && (
                <span className="text-accent" title="Premium">💎</span>
              )}
            </div>
            <p className="text-xs text-text-muted font-body">@{profile.username}</p>

            {profile.bio && (
              <p className="text-sm text-text mt-2 leading-relaxed whitespace-pre-wrap font-body">
                {profile.bio}
              </p>
            )}

            {/* Stitch Innovation: Trust & Veracity Rating Badge */}
            <div className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-verified/15 text-verified border border-verified/20 mt-1 shadow-xs">
              <SparklesIcon className="w-3.5 h-3.5 text-verified animate-pulse" />
              <span className="text-xs font-semibold">
                Top 1% Fact-Check Accuracy (98.4% Trust Rating)
              </span>
            </div>

            {/* Followers / Following / Posts Stats Grid */}
            <div className="grid grid-cols-3 gap-2 py-3 bg-surface-container rounded-2xl px-4 mt-2 border border-border">
              <div className="flex flex-col items-center sm:items-start">
                <span className="font-heading font-bold text-text text-base tabular-nums">
                  {followersCount}
                </span>
                <span className="text-[11px] text-text-muted uppercase tracking-wider">
                  Followers
                </span>
              </div>
              <div className="flex flex-col items-center sm:items-start">
                <span className="font-heading font-bold text-text text-base tabular-nums">
                  {profile.following_count}
                </span>
                <span className="text-[11px] text-text-muted uppercase tracking-wider">
                  Following
                </span>
              </div>
              <div className="flex flex-col items-center sm:items-start">
                <span className="font-heading font-bold text-text text-base tabular-nums">
                  {profile.posts_count}
                </span>
                <span className="text-[11px] text-text-muted uppercase tracking-wider">
                  Verified Reads
                </span>
              </div>
            </div>

            {/* Creator Tier & Research Intelligence Card */}
            <div className="relative overflow-hidden rounded-2xl bg-surface-container border border-border p-3.5 shadow-xs flex items-center justify-between gap-3 mt-1">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <SparklesIcon className="w-4 h-4 text-accent" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading font-bold text-xs text-text truncate">
                      Pro Research Intelligence Feed
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-warning/20 text-warning text-[10px] font-bold">
                      TIER 1
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted truncate">
                    Weekly multi-agent claim forensics · $8/mo
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-full bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold shrink-0 cursor-pointer transition-colors shadow-xs"
              >
                Subscribe
              </button>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-border">
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={`flex-1 py-3.5 text-center font-bold text-sm transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "posts" ? "text-accent font-semibold" : "text-text-muted hover:text-text"
            }`}
          >
            Posts
            {activeTab === "posts" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-accent rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("reels")}
            className={`flex-1 py-3.5 text-center font-bold text-sm transition-colors relative cursor-pointer min-h-[44px] ${
              activeTab === "reels" ? "text-accent font-semibold" : "text-text-muted hover:text-text"
            }`}
          >
            Reels
            {activeTab === "reels" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-accent rounded-full" />
            )}
          </button>
        </div>

        {/* Posts Stream or Private Account Locked State */}
        {!canViewContent ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3 animate-fade-in flex-1">
            <div className="w-16 h-16 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-3xl shadow-lg">
              🔒
            </div>
            <h3 className="font-bold text-text text-lg font-heading">This Account is Private</h3>
            <p className="text-xs text-text-muted max-w-sm leading-relaxed font-body">
              Follow @{profile.username} to see their photos, reels, and thoughts on LXAPP.
            </p>
            {!isFollowing && (
              <button
                type="button"
                onClick={handleFollowToggle}
                className="mt-2 px-6 py-2.5 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-2xl shadow-sm transition-colors cursor-pointer min-h-[44px]"
              >
                Follow @{profile.username}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col flex-1">
            {displayedPosts.length > 0 ? (
              displayedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onDeleted={(id) =>
                    setProfile((prev) =>
                      prev ? { ...prev, posts: prev.posts.filter((p) => p.id !== id) } : null
                    )
                  }
                />
              ))
            ) : (
              <div className="p-12 text-center text-xs text-text-muted font-body">
                No {activeTab} posted yet.
              </div>
            )}
          </div>
        )}
      </div>

      {/* ==========================================================
          PROFILE SETTINGS MODAL (Theme Mode & Preferences)
          ========================================================== */}
      <ProfileSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        isPrivate={isPrivate}
        onTogglePrivacy={handleTogglePrivacy}
        privacyLoading={privacyLoading}
      />

      {/* ==========================================================
          EDIT PROFILE MODAL
          ========================================================== */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-xs animate-fade-in font-body">
          <div className="w-full max-w-md bg-surface rounded-3xl p-6 border border-border shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="font-bold text-text text-base font-heading">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                className="text-text-muted hover:text-text p-1 cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-text-muted font-semibold block mb-1">First Name</label>
                <input
                  type="text"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-bg border border-border-input rounded-xl text-[16px] text-text outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs text-text-muted font-semibold block mb-1">Last Name</label>
                <input
                  type="text"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-bg border border-border-input rounded-xl text-[16px] text-text outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs text-text-muted font-semibold block mb-1">Bio</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-bg border border-border-input rounded-xl text-[16px] text-text outline-none focus:border-accent resize-none"
                  placeholder="Tell the community about yourself..."
                />
              </div>

              <div>
                <label className="text-xs text-text-muted font-semibold block mb-1">Profile Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                  className="text-xs text-text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-accent file:text-on-accent hover:file:bg-accent-hover cursor-pointer"
                />
              </div>

              {/* Theme Settings Inside Edit Profile */}
              <div className="pt-3 border-t border-border flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-text block font-heading">Theme Mode</span>
                  <span className="text-[11px] text-text-muted">Light, Dark, or System</span>
                </div>
                <ThemeToggle />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-text-muted hover:text-text rounded-xl cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 bg-accent hover:bg-accent-hover text-on-accent font-bold text-xs rounded-xl transition-colors cursor-pointer min-h-[44px]"
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
