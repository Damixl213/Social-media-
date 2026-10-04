"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  DiamondIcon,
  SparklesIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  UserIcon,
} from "@/components/icons/Icons";

export default function DashboardPage() {
  const { user, subscription, refreshUser } = useAuth();
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState("");

  const handleUpgrade = async () => {
    setUpgrading(true);
    setError("");

    try {
      const res = await api.post("/moderation/payment/initialize/", { amount: 2500 });
      if (res.ok && res.data?.authorization_url) {
        window.location.href = res.data.authorization_url;
      } else {
        setError(res.error || "Payment initialization failed.");
      }
    } catch {
      setError("Network error while connecting to payment gateway.");
    } finally {
      setUpgrading(false);
    }
  };

  const isPremium = user?.is_premium || subscription?.is_premium;
  const promptsUsed = user?.prompts_used_this_month ?? subscription?.prompts_used_this_month ?? 0;

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen p-4 sm:p-6 gap-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Dashboard & Subscription</h1>
            <p className="text-xs text-slate-400">Manage your premium plan, query usage, and account settings</p>
          </div>
          {user?.is_staff && (
            <Link
              href="/admin"
              className="px-3.5 py-1.5 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-300 font-bold text-xs hover:bg-purple-500/30 transition"
            >
              Admin Portal &rarr;
            </Link>
          )}
        </div>

        {/* User Account Overview */}
        <div className="glass-panel p-6 rounded-3xl border border-white/10 flex items-center gap-4 bg-gradient-to-r from-slate-900 to-slate-950">
          <div className="w-14 h-14 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-xl ring-2 ring-cyan-500">
            {user?.profile_picture ? (
              <img src={user.profile_picture} alt={user.username} className="w-full h-full object-cover" />
            ) : (
              (user?.username || "U").slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white truncate">
                {user?.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user?.username}
              </h2>
              {isPremium && (
                <span className="px-2.5 py-0.5 bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold rounded-full">
                  PREMIUM
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">@{user?.username} &middot; {user?.email}</p>
          </div>
          <Link
            href={user?.username ? `/profile/${user.username}` : "/profile"}
            className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white font-semibold text-xs rounded-xl transition shrink-0"
          >
            View Profile
          </Link>
        </div>

        {/* Plan Metric Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Current Tier</span>
            <div className="flex items-center gap-2 mt-2">
              <DiamondIcon className={`w-5 h-5 ${isPremium ? "text-amber-400" : "text-slate-400"}`} />
              <h3 className="text-xl font-bold text-white">{isPremium ? "Premium" : "Free Tier"}</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {isPremium ? "Unlimited monthly queries" : "5 free fact-checks / month"}
            </p>
          </div>

          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">AI Queries Used</span>
            <h3 className="text-xl font-bold text-cyan-400 mt-2">
              {promptsUsed} {isPremium ? "(Unlimited)" : "/ 5"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              {isPremium ? "No limit on premium" : `${Math.max(0, 5 - promptsUsed)} prompts remaining`}
            </p>
          </div>

          <div className="glass-panel p-5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-400 font-semibold block">Premium Status</span>
            <h3 className="text-sm font-bold text-white mt-2">
              {user?.premium_until ? new Date(user.premium_until).toLocaleDateString() : "Free Plan"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              {user?.premium_until ? "Auto-renew or manual extension" : "Ready to upgrade"}
            </p>
          </div>
        </div>

        {/* Upgrade / Billing Panel */}
        <div className="glass-panel p-6 rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-950/20 via-slate-900 to-indigo-950/20 flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-400/20 text-amber-400 flex items-center justify-center">
                <DiamondIcon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">LXapp Premium Pass</h3>
                <p className="text-xs text-slate-400">Unlock maximum power, speed, and safety</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-white">₦2,500</span>
              <span className="text-xs text-slate-400 block">/ 30 days</span>
            </div>
          </div>

          {/* Benefits list */}
          <div className="grid gap-2 sm:grid-cols-2 pt-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Unlimited Grok-style AI Fact-Check queries</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Priority feed ranking boost</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Exclusive Verified Diamond Badge (💎)</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Secure Paystack Card, USSD, and Bank Transfer</span>
            </div>
          </div>

          {error && <p className="text-xs text-red-400 bg-red-500/10 p-2.5 rounded-xl">{error}</p>}

          <div className="pt-2">
            <button
              onClick={handleUpgrade}
              disabled={upgrading}
              className="w-full py-3.5 bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-amber-500/20 transition hover:scale-[1.01]"
            >
              {upgrading ? "Connecting to Paystack..." : isPremium ? "Extend Premium Subscription (₦2,500)" : "Upgrade to Premium with Paystack (₦2,500)"}
            </button>
          </div>
        </div>

        {/* Security & Password Reset Shortcut */}
        <div className="glass-panel p-5 rounded-3xl border border-white/10 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-white">Password & Security</h4>
            <p className="text-xs text-slate-400">Need to update your password with OTP?</p>
          </div>
          <Link
            href="/forgot-password"
            className="px-4 py-2 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white rounded-xl transition"
          >
            Reset Password
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
