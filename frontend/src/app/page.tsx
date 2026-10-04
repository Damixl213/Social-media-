"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import Feed from "@/components/Feed";
import {
  SparklesIcon,
  ShieldCheckIcon,
  ReelsIcon,
  MessageIcon,
  DiamondIcon,
} from "@/components/icons/Icons";

export default function HomePage() {
  const { isLoggedIn, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Logged-in view: Render the social feed inside the standard 3-column app layout
  if (isLoggedIn) {
    return (
      <AppLayout>
        <Feed />
      </AppLayout>
    );
  }

  // Public visitor view: High-conversion modern landing page
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 selection:bg-cyan-500 selection:text-slate-950 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 glass-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-500 p-[2px] shadow-lg shadow-cyan-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center font-extrabold text-cyan-400 text-lg">
                LX
              </div>
            </div>
            <span className="text-xl font-black tracking-tight text-white">LXapp</span>
          </div>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white rounded-xl transition"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-cyan-300 hover:from-cyan-300 hover:to-cyan-200 rounded-xl shadow-lg shadow-cyan-500/20 transition hover:scale-105"
            >
              Join Now
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-24 grid gap-12 lg:grid-cols-[1.2fr,0.8fr] items-center">
        <div className="flex flex-col gap-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold w-fit">
            <SparklesIcon className="w-4 h-4" />
            <span>Next-Gen Social Network with BERT AI</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.1] text-white">
            Your Social World, <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400">
              Intelligent & Verified.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
            Experience next-level connection. Post updates, watch short-form reels, chat with friends, and protect your timeline with real-time AI Fact-Checking.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/register"
              className="px-8 py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-base rounded-2xl shadow-xl shadow-cyan-500/25 transition hover:scale-105"
            >
              Create Free Account
            </Link>
            <Link
              href="/login"
              className="px-8 py-3.5 border border-white/15 hover:bg-white/10 text-white font-semibold text-base rounded-2xl transition"
            >
              Sign In
            </Link>
          </div>

          <div className="flex items-center gap-6 pt-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-emerald-400" /> Real-time Fake News Defense
            </span>
            <span className="flex items-center gap-1.5">
              <DiamondIcon className="w-4 h-4 text-amber-400" /> Paystack Instant Checkout
            </span>
          </div>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="glass-panel p-5 rounded-3xl border border-white/10 hover:border-cyan-500/40 transition flex flex-col gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-base">Smart AI Fact-Checking</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Grok-style AI claim verification powered by Google Fact Check API and BERT NLP model.
            </p>
          </div>

          <div className="glass-panel p-5 rounded-3xl border border-white/10 hover:border-purple-500/40 transition flex flex-col gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <ReelsIcon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-base">Short-Form Reels</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Vertical video player with fast engagement, audio tracks, hashtags, and instant likes.
            </p>
          </div>

          <div className="glass-panel p-5 rounded-3xl border border-white/10 hover:border-indigo-500/40 transition flex flex-col gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <MessageIcon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-base">Direct & Group Chat</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Instant 1-on-1 private DMs and multi-user community groups.
            </p>
          </div>

          <div className="glass-panel p-5 rounded-3xl border border-white/10 hover:border-amber-500/40 transition flex flex-col gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <DiamondIcon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-base">Monetization & Tiers</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Seamless ₦2,500/month Paystack checkout for unlimited AI queries and creator badges.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-6 px-6 text-center text-xs text-slate-500">
        &copy; 2026 LXapp Social Network. Built for intelligent social interaction.
      </footer>
    </main>
  );
}
