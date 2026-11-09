"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { api, resolveMediaUrl } from "@/lib/api";
import {
  BellIcon,
  HeartIcon,
  ChatBubbleIcon,
  RepostIcon,
  UserIcon,
  CheckCircleIcon,
  TrashIcon,
  UsersGroupIcon,
  SparklesIcon,
} from "@/components/icons/Icons";

interface NotificationItem {
  id: number;
  notification_type: "like" | "comment" | "follow" | "repost" | "group_invite" | "group_tag";
  actor_username: string;
  actor_id: number;
  actor_profile_picture?: string | null;
  content: string;
  post_id?: number;
  comment_id?: number;
  group_id?: number;
  group_name?: string;
  invitation_status?: "pending" | "accepted" | "declined";
  is_read: boolean;
  created_at: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const loadNotifications = async () => {
    setLoading(true);
    const res = await api.get<{ count: number; results: NotificationItem[] }>("/users/notifications/");
    setLoading(false);
    if (res.ok && res.data) {
      const items = Array.isArray(res.data) ? res.data : res.data.results || [];
      setNotifications(items);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAsRead = async (id: number) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await api.post(`/users/notifications/${id}/read/`);
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await api.post("/users/notifications/read-all/");
  };

  const deleteNotification = async (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await api.delete(`/users/notifications/${id}/delete/`);
  };

  // Group Invitation Response (Accept / Decline)
  const handleRespondInvite = async (n: NotificationItem, action: "accept" | "decline") => {
    if (!n.group_id) return;
    setActionLoadingId(n.id);

    const res = await api.post(`/messages/group-chats/${n.group_id}/invitations/${n.id}/respond/`, {
      action,
    });
    setActionLoadingId(null);

    if (res.ok) {
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === n.id
            ? { ...item, invitation_status: action === "accept" ? "accepted" : "declined", is_read: true }
            : item
        )
      );
      if (action === "accept") {
        alert(`Joined '${n.group_name}'! You are now following the creator @${n.actor_username}.`);
      }
    } else {
      alert(res.error || "Failed to process invitation response.");
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "like":
        return <HeartIcon className="w-4 h-4 text-rose-500 fill-current" />;
      case "comment":
        return <ChatBubbleIcon className="w-4 h-4 text-cyan-400" />;
      case "repost":
        return <RepostIcon className="w-4 h-4 text-emerald-400" />;
      case "follow":
        return <UserIcon className="w-4 h-4 text-indigo-400" />;
      case "group_invite":
        return <UsersGroupIcon className="w-4 h-4 text-purple-400" />;
      case "group_tag":
        return <SparklesIcon className="w-4 h-4 text-amber-400" />;
      default:
        return <BellIcon className="w-4 h-4 text-cyan-400" />;
    }
  };

  const filtered = notifications.filter((n) => (filter === "unread" ? !n.is_read : true));

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-20 glass-header p-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg text-white">Notifications</h1>
            <p className="text-xs text-slate-400">Activity and group invitations</p>
          </div>

          {notifications.some((n) => !n.is_read) && (
            <button
              onClick={markAllAsRead}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/15 text-xs font-semibold text-cyan-300 rounded-xl transition flex items-center gap-1.5"
            >
              <CheckCircleIcon className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </header>

        {/* Filter Bar */}
        <div className="flex items-center gap-2 p-3 border-b border-white/5 bg-slate-950/40">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
              filter === "all" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
              filter === "unread" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Unread ({notifications.filter((n) => !n.is_read).length})
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex flex-col divide-y divide-white/5 flex-1">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading notifications...</div>
          ) : filtered.length > 0 ? (
            filtered.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markAsRead(n.id)}
                className={`p-4 flex items-start justify-between gap-3 transition cursor-pointer ${
                  n.is_read ? "hover:bg-white/[0.02]" : "bg-cyan-500/5 hover:bg-cyan-500/10"
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    {getIcon(n.notification_type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 leading-relaxed">
                      <Link
                        href={`/profile/${n.actor_username}`}
                        className="font-bold text-white hover:text-cyan-400 mr-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        @{n.actor_username}
                      </Link>
                      {n.content}
                    </p>

                    {/* Post Link */}
                    {n.post_id && (
                      <Link
                        href={`/Post/${n.post_id}`}
                        className="text-xs text-cyan-400 hover:underline mt-1 inline-block"
                        onClick={(e) => e.stopPropagation()}
                      >
                        View Post &rarr;
                      </Link>
                    )}

                    {/* Group Tag / Announcement Link */}
                    {n.notification_type === "group_tag" && n.group_id && (
                      <Link
                        href="/messages"
                        className="text-xs text-purple-400 hover:underline mt-1 inline-block font-semibold"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Open Group Chat &rarr;
                      </Link>
                    )}

                    {/* Group Invite Interactive Yes/No Card */}
                    {n.notification_type === "group_invite" && (
                      <div className="mt-3 p-3 bg-purple-950/30 border border-purple-500/30 rounded-2xl flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-purple-300">
                            Group: {n.group_name || "Community Group"}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Status: <span className="uppercase font-mono font-bold text-purple-200">{n.invitation_status || "pending"}</span>
                          </span>
                        </div>

                        {n.invitation_status === "pending" || !n.invitation_status ? (
                          <>
                            <p className="text-[11px] text-slate-300">
                              Accepting this invitation will add you to the group and automatically follow the creator <strong className="text-white">@{n.actor_username}</strong>.
                            </p>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={actionLoadingId === n.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRespondInvite(n, "accept");
                                }}
                                className="px-3.5 py-1.5 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition disabled:opacity-50"
                              >
                                {actionLoadingId === n.id ? "Joining..." : "Yes, Join Group"}
                              </button>

                              <button
                                type="button"
                                disabled={actionLoadingId === n.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRespondInvite(n, "decline");
                                }}
                                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-slate-300 font-semibold text-xs rounded-xl transition"
                              >
                                No, Decline
                              </button>
                            </div>
                          </>
                        ) : n.invitation_status === "accepted" ? (
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircleIcon className="w-4 h-4" />
                              Joined & Following Creator
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push("/messages");
                              }}
                              className="text-xs text-purple-300 font-semibold hover:underline"
                            >
                              Go to Chat &rarr;
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Invitation declined.
                          </span>
                        )}
                      </div>
                    )}

                    <time className="text-[10px] text-slate-500 block mt-1.5">
                      {new Date(n.created_at).toLocaleString()}
                    </time>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 mr-1" />
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(n.id);
                    }}
                    className="p-1 text-slate-500 hover:text-red-400 transition"
                    title="Delete notification"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center flex flex-col items-center justify-center gap-3 text-slate-500">
              <BellIcon className="w-10 h-10 text-slate-700" />
              <h3 className="font-bold text-white text-base">No notifications yet</h3>
              <p className="text-xs text-slate-400 max-w-xs">
                When people like your posts, comment, follow you, or invite you to groups, you will be notified here.
              </p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
