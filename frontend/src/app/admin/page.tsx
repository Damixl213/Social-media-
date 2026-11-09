"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  ShieldCheckIcon,
  UserIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  TrashIcon,
} from "@/components/icons/Icons";

interface UserRow {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
  is_staff: boolean;
}

interface AccountAppealRow {
  id: number;
  user?: number | null;
  username: string;
  email: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  admin_notes?: string;
  created_at: string;
}

export default function AdminPage() {
  const router = useRouter();
  const { user, isLoggedIn } = useAuth();
  const [activeTab, setActiveTab] = useState<"users" | "appeals">("users");

  const [users, setUsers] = useState<UserRow[]>([]);
  const [appeals, setAppeals] = useState<AccountAppealRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [recoveryTarget, setRecoveryTarget] = useState("");

  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.get<UserRow[]>("/users/admin/users/"),
      api.get<AccountAppealRow[]>("/users/admin/appeals/"),
    ]).then(([usersRes, appealsRes]) => {
      setLoading(false);
      if (usersRes.ok && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      } else if (usersRes.status === 403) {
        router.push("/");
      }

      if (appealsRes.ok && Array.isArray(appealsRes.data)) {
        setAppeals(appealsRes.data);
      }
    });
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    loadData();
  }, [isLoggedIn]);

  // Toggle Activate / Deactivate
  const toggleUser = async (userId: number) => {
    const res = await api.post(`/users/admin/users/${userId}/toggle-status/`);
    if (res.ok && res.data) {
      setMessage(res.data.message || "User status updated");
      setUsers((current) =>
        current.map((u) => (u.id === userId ? { ...u, is_active: res.data.is_active } : u))
      );
    } else {
      setMessage(res.error || "Action failed");
    }
  };

  // Delete User Permanently
  const handleDeleteUser = async (userId: number, targetUsername: string) => {
    if (!confirm(`Are you sure you want to permanently delete @${targetUsername}? This will remove all their data and disable their groups.`)) {
      return;
    }

    const res = await api.delete(`/users/admin/users/${userId}/delete/`);
    if (res.ok) {
      setMessage(`User @${targetUsername} has been permanently deleted.`);
      setUsers((current) => current.filter((u) => u.id !== userId));
    } else {
      setMessage(res.error || "Failed to delete user.");
    }
  };

  // Process Appeal (Approve / Reject)
  const handleAppealAction = async (appealId: number, action: "approve" | "reject") => {
    const res = await api.post(`/users/admin/appeals/${appealId}/action/`, { action });
    if (res.ok) {
      setMessage(res.data?.message || `Appeal ${action}d.`);
      setAppeals((prev) =>
        prev.map((a) => (a.id === appealId ? { ...a, status: action === "approve" ? "approved" : "rejected" } : a))
      );
      // Reload users to reflect reactivation
      const usersRes = await api.get<UserRow[]>("/users/admin/users/");
      if (usersRes.ok && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      }
    } else {
      setMessage(res.error || "Failed to process appeal.");
    }
  };

  const sendRecoveryOtp = async () => {
    if (!recoveryTarget.trim()) return;
    const res = await api.post("/users/password-reset/request/", {
      username: recoveryTarget.trim(),
    });
    setMessage(res.ok ? "Recovery OTP email sent." : res.error || "Failed to send OTP.");
  };

  const pendingAppealsCount = appeals.filter((a) => a.status === "pending").length;

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen p-4 sm:p-6 gap-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <ShieldCheckIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">Admin Control Center</h1>
              <p className="text-xs text-slate-400">User moderation, account deletion & reactivation appeals</p>
            </div>
          </div>
        </div>

        {message && (
          <div className="p-3.5 bg-cyan-500/10 border border-cyan-500/30 rounded-2xl text-xs text-cyan-300 flex items-center justify-between">
            <span>{message}</span>
            <button onClick={() => setMessage("")} className="text-slate-400 hover:text-white">✕</button>
          </div>
        )}

        {/* Metrics Grid */}
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Total Users</span>
            <h2 className="text-2xl font-bold text-white mt-1">{users.length}</h2>
          </div>
          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Active Accounts</span>
            <h2 className="text-2xl font-bold text-emerald-400 mt-1">
              {users.filter((u) => u.is_active).length}
            </h2>
          </div>
          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Deactivated Users</span>
            <h2 className="text-2xl font-bold text-red-400 mt-1">
              {users.filter((u) => !u.is_active).length}
            </h2>
          </div>
          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Pending Appeals</span>
            <h2 className="text-2xl font-bold text-amber-400 mt-1">{pendingAppealsCount}</h2>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-2">
          <button
            onClick={() => setActiveTab("users")}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs transition ${
              activeTab === "users"
                ? "bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            User Accounts ({users.length})
          </button>

          <button
            onClick={() => setActiveTab("appeals")}
            className={`px-5 py-2.5 rounded-2xl font-bold text-xs transition relative flex items-center gap-2 ${
              activeTab === "appeals"
                ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <span>Reactivation Appeals</span>
            {pendingAppealsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black">
                {pendingAppealsCount}
              </span>
            )}
          </button>
        </div>

        {/* ---------------- USERS MANAGEMENT TAB ---------------- */}
        {activeTab === "users" && (
          <div className="flex flex-col gap-6 animate-fade-in">
            {/* Password Recovery OTP Dispatcher */}
            <div className="glass-panel p-5 rounded-3xl border border-white/10 flex flex-col gap-3">
              <h3 className="text-sm font-bold text-white">Manual Password Recovery Dispatcher</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={recoveryTarget}
                  onChange={(e) => setRecoveryTarget(e.target.value)}
                  placeholder="Enter username or email address..."
                  className="flex-1 px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-cyan-400"
                />
                <button
                  onClick={sendRecoveryOtp}
                  className="px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl transition shrink-0"
                >
                  Send Recovery OTP
                </button>
              </div>
            </div>

            {/* Users Table */}
            <div className="glass-panel rounded-3xl border border-white/10 overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="font-bold text-sm text-white">Registered Users</h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/5 text-slate-400 uppercase font-semibold">
                    <tr>
                      <th className="px-4 py-3">Username</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-200">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.02] transition">
                        <td className="px-4 py-3 font-semibold text-white">@{u.username}</td>
                        <td className="px-4 py-3 text-slate-400">{u.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.is_active ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                            }`}
                          >
                            {u.is_active ? "Active" : "Deactivated"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-slate-400">{u.is_staff ? "Admin" : "Member"}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Activate / Deactivate Toggle */}
                            <button
                              onClick={() => toggleUser(u.id)}
                              className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition ${
                                u.is_active
                                  ? "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30"
                                  : "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30"
                              }`}
                            >
                              {u.is_active ? "Deactivate" : "Activate"}
                            </button>

                            {/* Delete User */}
                            {user?.id !== u.id && (
                              <button
                                onClick={() => handleDeleteUser(u.id, u.username)}
                                className="px-2.5 py-1.5 rounded-xl font-bold text-[11px] text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition flex items-center gap-1"
                                title="Delete user permanently"
                              >
                                <TrashIcon className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- REACTIVATION APPEALS TAB ---------------- */}
        {activeTab === "appeals" && (
          <div className="flex flex-col gap-4 animate-fade-in">
            {appeals.length === 0 ? (
              <div className="glass-panel rounded-3xl p-12 text-center text-slate-500 text-xs border border-white/10">
                No account reactivation appeals submitted yet.
              </div>
            ) : (
              appeals.map((appeal) => (
                <div
                  key={appeal.id}
                  className={`glass-panel rounded-3xl p-5 border transition flex flex-col gap-3 ${
                    appeal.status === "pending"
                      ? "border-amber-500/30 bg-amber-500/[0.02]"
                      : appeal.status === "approved"
                      ? "border-emerald-500/30"
                      : "border-red-500/30 opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-white">@{appeal.username || "user"}</h4>
                        <span className="text-xs text-slate-400">&lt;{appeal.email}&gt;</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            appeal.status === "pending"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                              : appeal.status === "approved"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-red-500/20 text-red-300 border border-red-500/40"
                          }`}
                        >
                          {appeal.status}
                        </span>
                      </div>
                      <time className="text-[11px] text-slate-500 mt-0.5 block">
                        Submitted: {new Date(appeal.created_at).toLocaleString()}
                      </time>
                    </div>

                    {appeal.status === "pending" && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAppealAction(appeal.id, "approve")}
                          className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition"
                        >
                          Approve &amp; Reactivate
                        </button>
                        <button
                          onClick={() => handleAppealAction(appeal.id, "reject")}
                          className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 font-bold text-xs rounded-xl transition"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {appeal.message}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
