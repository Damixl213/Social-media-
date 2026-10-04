"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import PostCard, { PostType } from "@/components/PostCard";
import { api, postForm } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  UserIcon,
  DiamondIcon,
  SparklesIcon,
  ReelsIcon,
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

  const [profile, setProfile] = useState<ProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"posts" | "reels">("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);
  const [privacyLoading, setPrivacyLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Edit Profile modal
  const [isEditOpen, setIsEditOpen] = useState(false);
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

    setLoading(true);
    api.get<ProfileDetail>(`/users/profile/${username}/`).then((res) => {
      setLoading(false);
      if (res.ok && res.data) {
        setProfile(res.data);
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
    
    // Refresh profile to update content visibility if following private account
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
          <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!profile) {
    return (
      <AppLayout>
        <div className="p-12 text-center text-slate-400">
          <UserIcon className="w-12 h-12 text-slate-600 mx-auto mb-2" />
          <h2 className="text-lg font-bold text-white">Profile not found</h2>
          <p className="text-xs text-slate-500 mt-1">This user account does not exist or has been deleted.</p>
        </div>
      </AppLayout>
    );
  }

  const displayedPosts = (profile.posts || []).filter((p) =>
    activeTab === "reels" ? p.post_type === "reel" : true
  );

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen relative">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-4 right-4 z-50 px-4 py-2 bg-cyan-500 text-slate-950 font-bold text-xs rounded-2xl shadow-2xl animate-fade-in">
            {toastMessage}
          </div>
        )}

        {/* Banner Cover */}
        <div className="h-44 sm:h-56 bg-gradient-to-r from-cyan-600 via-indigo-700 to-purple-800 relative">
          <div className="absolute inset-0 bg-black/20" />
        </div>

        {/* Profile Info Header */}
        <div className="px-5 pb-5 border-b border-white/10 relative">
          {/* Avatar & Actions Row */}
          <div className="flex items-end justify-between -mt-16 mb-4">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full ring-4 ring-slate-950 bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center font-bold text-white text-2xl shadow-2xl">
              {profile.profile_picture ? (
                <img src={profile.profile_picture} alt={profile.username} className="w-full h-full object-cover" />
              ) : (
                profile.username.slice(0, 2).toUpperCase()
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              {isMe ? (
                <>
                  {/* Account Privacy Switch */}
                  <button
                    onClick={handleTogglePrivacy}
                    disabled={privacyLoading}
                    className={`px-3.5 py-2 rounded-2xl font-bold text-xs transition border flex items-center gap-1.5 ${
                      isPrivate
                        ? "bg-purple-500/20 border-purple-500/40 text-purple-300 hover:bg-purple-500/30"
                        : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                    }`}
                    title="Toggle public or private account"
                  >
                    <span>{isPrivate ? "🔒 Private" : "🌐 Public"}</span>
                  </button>

                  <button
                    onClick={() => setIsEditOpen(true)}
                    className="px-5 py-2 rounded-2xl border border-white/20 hover:bg-white/10 text-white font-bold text-xs transition"
                  >
                    Edit Profile
                  </button>
                </>
              ) : (
                <button
                  onClick={handleFollowToggle}
                  className={`px-6 py-2 rounded-2xl font-bold text-xs transition ${
                    isFollowing
                      ? "border border-white/20 text-slate-300 hover:bg-red-500/10 hover:text-red-400"
                      : "bg-white text-slate-950 hover:bg-cyan-400"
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
              <h1 className="text-xl font-bold text-white">
                {profile.first_name ? `${profile.first_name} ${profile.last_name || ""}`.trim() : profile.username}
              </h1>
              {isPrivate && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold" title="Private Account">
                  🔒 Private
                </span>
              )}
              {isMe && currentUser?.is_premium && (
                <span className="text-amber-400" title="Premium">💎</span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono">@{profile.username}</p>

            {profile.bio && (
              <p className="text-sm text-slate-200 mt-2 leading-relaxed whitespace-pre-wrap">
                {profile.bio}
              </p>
            )}

            {/* Followers / Following Stats */}
            <div className="flex items-center gap-6 mt-4 text-xs">
              <div className="flex items-center gap-1">
                <span className="font-bold text-white text-sm">{profile.following_count}</span>
                <span className="text-slate-400">Following</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="font-bold text-white text-sm">{followersCount}</span>
                <span className="text-slate-400">Followers</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="font-bold text-white text-sm">{profile.posts_count}</span>
                <span className="text-slate-400">Posts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-white/10">
          <button
            onClick={() => setActiveTab("posts")}
            className={`flex-1 py-3.5 text-center font-bold text-sm transition relative ${
              activeTab === "posts" ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Posts
            {activeTab === "posts" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-cyan-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab("reels")}
            className={`flex-1 py-3.5 text-center font-bold text-sm transition relative ${
              activeTab === "reels" ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Reels
            {activeTab === "reels" && (
              <span className="absolute bottom-0 left-1/4 right-1/4 h-1 bg-purple-400 rounded-full" />
            )}
          </button>
        </div>

        {/* Posts Stream or Private Account Locked State */}
        {!canViewContent ? (
          <div className="p-12 text-center flex flex-col items-center justify-center gap-3 animate-fade-in flex-1">
            <div className="w-16 h-16 rounded-full bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 text-3xl shadow-xl shadow-purple-500/10">
              🔒
            </div>
            <h3 className="font-extrabold text-white text-lg">This Account is Private</h3>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Follow @{profile.username} to see their photos, reels, and thoughts on LXapp.
            </p>
            {!isFollowing && (
              <button
                onClick={handleFollowToggle}
                className="mt-2 px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs rounded-2xl shadow-lg shadow-cyan-500/25 transition"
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
              <div className="p-12 text-center text-xs text-slate-500">
                No {activeTab} posted yet.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 border border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-white text-base">Edit Profile</h3>
              <button onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">First Name</label>
                <input
                  type="text"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">Last Name</label>
                <input
                  type="text"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">Bio</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-cyan-400 resize-none"
                  placeholder="Tell the community about yourself..."
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">Profile Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setEditFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cyan-500 file:text-slate-950 hover:file:bg-cyan-400 cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl transition"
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
