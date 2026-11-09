"use client";

import React, { useState } from "react";
import { useTheme, Theme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import {
  SettingsIcon,
  SparklesIcon,
  ShieldCheckIcon,
  XIcon,
} from "@/components/icons/Icons";

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPrivate?: boolean;
  onTogglePrivacy?: () => void;
  privacyLoading?: boolean;
}

export function ProfileSettingsModal({
  isOpen,
  onClose,
  isPrivate = false,
  onTogglePrivacy,
  privacyLoading = false,
}: ProfileSettingsModalProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { logout, user } = useAuth();

  // Local preferences toggles
  const [highContrast, setHighContrast] = useState(false);
  const [autoScan, setAutoScan] = useState(true);
  const [verdictAlerts, setVerdictAlerts] = useState(true);
  const [mentionsDMs, setMentionsDMs] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-bg/80 backdrop-blur-md animate-fade-in font-body overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-3xl shadow-2xl overflow-hidden relative my-auto max-h-[92vh] flex flex-col">
        {/* Top Header with Drag Handle & Done Button */}
        <div className="flex flex-col items-center pt-3 px-5 pb-3 border-b border-border bg-surface-container/60 shrink-0">
          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-border-input/40 mb-2.5"
          />
          <div className="flex items-center justify-between w-full min-h-[44px]">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-accent/15 flex items-center justify-center text-accent">
                <SettingsIcon className="w-4 h-4" />
              </span>
              <h2
                id="settings-modal-title"
                className="font-heading font-bold text-lg text-text"
              >
                Settings & Preferences
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full bg-accent/15 hover:bg-accent/25 text-accent font-heading font-semibold text-xs transition-colors cursor-pointer min-h-[36px]"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* ==========================================================
              SECTION 1: THEME MODE (Stitch 3-Segment Preview Cards)
              ========================================================== */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-heading font-bold text-sm text-text">
                Theme Mode
              </span>
              <span className="text-[11px] font-semibold text-verified flex items-center gap-1.5 tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-verified animate-pulse" />
                Dynamic Adaptive
              </span>
            </div>

            {/* Segmented Cards */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {/* Light Theme Card */}
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`relative flex flex-col items-center p-2.5 rounded-2xl border text-center transition-all cursor-pointer min-h-[100px] ${
                  theme === "light"
                    ? "border-accent bg-surface-container-high ring-2 ring-accent shadow-sm"
                    : "border-border bg-surface-container hover:bg-surface-hover"
                }`}
              >
                {theme === "light" && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-accent text-on-accent text-xs flex items-center justify-center font-bold shadow-md">
                    ✓
                  </span>
                )}
                {/* Mini Light Preview */}
                <div className="w-full h-11 rounded-lg bg-[#FFFFFF] border border-[#DDE1E8] shadow-xs flex flex-col p-1.5 justify-between mb-2">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#4F5BD5]" />
                    <span className="w-7 h-1 rounded-full bg-[#DDE1E8]" />
                  </div>
                  <div className="w-4/5 h-1 rounded-full bg-[#DDE1E8]" />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs">☀️</span>
                  <span
                    className={`text-xs font-semibold ${
                      theme === "light" ? "text-accent" : "text-text-muted"
                    }`}
                  >
                    Light
                  </span>
                </div>
              </button>

              {/* Dark Theme Card */}
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`relative flex flex-col items-center p-2.5 rounded-2xl border text-center transition-all cursor-pointer min-h-[100px] ${
                  theme === "dark"
                    ? "border-accent bg-surface-container-high ring-2 ring-accent shadow-sm"
                    : "border-border bg-surface-container hover:bg-surface-hover"
                }`}
              >
                {theme === "dark" && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-accent text-on-accent text-xs flex items-center justify-center font-bold shadow-md">
                    ✓
                  </span>
                )}
                {/* Mini Dark Preview */}
                <div className="w-full h-11 rounded-lg bg-[#0F1115] border border-[#2A2F3A] shadow-inner flex flex-col p-1.5 justify-between mb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#8B9CFF]" />
                      <span className="w-7 h-1 rounded-full bg-[#2A2F3A]" />
                    </div>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4EDEA3]" />
                  </div>
                  <div className="w-4/5 h-1 rounded-full bg-[#2A2F3A]" />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs">🌙</span>
                  <span
                    className={`text-xs font-semibold ${
                      theme === "dark" ? "text-accent" : "text-text-muted"
                    }`}
                  >
                    Dark
                  </span>
                </div>
              </button>

              {/* System Theme Card */}
              <button
                type="button"
                onClick={() => setTheme("system")}
                className={`relative flex flex-col items-center p-2.5 rounded-2xl border text-center transition-all cursor-pointer min-h-[100px] ${
                  theme === "system"
                    ? "border-accent bg-surface-container-high ring-2 ring-accent shadow-sm"
                    : "border-border bg-surface-container hover:bg-surface-hover"
                }`}
              >
                {theme === "system" && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-accent text-on-accent text-xs flex items-center justify-center font-bold shadow-md">
                    ✓
                  </span>
                )}
                {/* Mini System Split Preview */}
                <div className="w-full h-11 rounded-lg overflow-hidden flex border border-border shadow-xs mb-2">
                  <div className="w-1/2 h-full bg-[#FFFFFF] p-1.5 flex flex-col justify-between border-r border-[#DDE1E8]">
                    <span className="w-2 h-1 rounded-full bg-[#4F5BD5]" />
                    <span className="w-full h-1 rounded-full bg-[#DDE1E8]" />
                  </div>
                  <div className="w-1/2 h-full bg-[#0F1115] p-1.5 flex flex-col justify-between items-end">
                    <span className="w-2 h-1 rounded-full bg-[#8B9CFF]" />
                    <span className="w-full h-1 rounded-full bg-[#2A2F3A]" />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs">💻</span>
                  <span
                    className={`text-xs font-semibold ${
                      theme === "system" ? "text-accent" : "text-text-muted"
                    }`}
                  >
                    System
                  </span>
                </div>
              </button>
            </div>

            {/* High Credibility Contrast Badges Toggle */}
            <div className="flex items-center justify-between min-h-[48px] px-4 py-2.5 rounded-2xl bg-surface-container border border-border mt-1">
              <div className="flex flex-col pr-2">
                <span className="font-medium text-xs text-text">
                  High Credibility Contrast
                </span>
                <span className="text-[11px] text-text-muted">
                  Intensifies badge luminance for critical veracity tags
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={highContrast}
                  onChange={(e) => setHighContrast(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-on-accent" />
              </label>
            </div>
          </section>

          {/* ==========================================================
              SECTION 2: ACCOUNT & PRIVACY
              ========================================================== */}
          <section className="flex flex-col gap-3">
            <h3 className="font-heading font-bold text-sm text-text">
              Account & Privacy
            </h3>

            {/* Private Account */}
            <div className="flex items-center justify-between min-h-[48px] px-4 py-2.5 rounded-2xl bg-surface-container border border-border">
              <div className="flex items-start gap-2.5 min-w-0 pr-2">
                <span className="text-base mt-0.5">🔒</span>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium text-xs text-text">Private Account</span>
                  <span className="text-[11px] text-text-muted">
                    Only approved followers can view non-public analysis
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  disabled={privacyLoading}
                  onChange={onTogglePrivacy}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-on-accent" />
              </label>
            </div>

            {/* AI Fact-Check Auto-Scan */}
            <div className="flex items-center justify-between min-h-[48px] px-4 py-2.5 rounded-2xl bg-surface-container border border-border">
              <div className="flex items-start gap-2.5 min-w-0 pr-2">
                <div className="relative mt-0.5 shrink-0">
                  <ShieldCheckIcon className="w-4 h-4 text-verified" />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-medium text-xs text-text">
                      AI Fact-Check Auto-Scan
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-verified/15 text-verified text-[10px] uppercase font-bold">
                      Active
                    </span>
                  </div>
                  <span className="text-[11px] text-text-muted">
                    Automatically scan links in your feed for veracity warnings
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={autoScan}
                  onChange={(e) => setAutoScan(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-verified peer-checked:after:bg-on-accent" />
              </label>
            </div>
          </section>

          {/* ==========================================================
              SECTION 3: NOTIFICATIONS & INTELLIGENCE ALERTS
              ========================================================== */}
          <section className="flex flex-col gap-2.5">
            <h3 className="font-heading font-bold text-sm text-text">
              Notifications & Intelligence Alerts
            </h3>

            <div className="flex flex-col divide-y divide-border rounded-2xl bg-surface-container border border-border">
              {/* Fact-Check Verdict Alerts */}
              <div className="flex items-center justify-between min-h-[48px] px-4 py-3">
                <div className="flex flex-col pr-2">
                  <span className="font-medium text-xs text-text">
                    Fact-Check Verdict Alerts
                  </span>
                  <span className="text-[11px] text-text-muted">
                    Notify when a disputed claim you reposted is verified
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={verdictAlerts}
                    onChange={(e) => setVerdictAlerts(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-on-accent" />
                </label>
              </div>

              {/* Mentions & Direct Messages */}
              <div className="flex items-center justify-between min-h-[48px] px-4 py-3">
                <div className="flex flex-col pr-2">
                  <span className="font-medium text-xs text-text">
                    Mentions & Direct Messages
                  </span>
                  <span className="text-[11px] text-text-muted">
                    Priority pings from peer researchers and subscribed feeds
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={mentionsDMs}
                    onChange={(e) => setMentionsDMs(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-on-accent" />
                </label>
              </div>

              {/* Weekly Truth & Credibility Digest */}
              <div className="flex items-center justify-between min-h-[48px] px-4 py-3">
                <div className="flex flex-col pr-2">
                  <span className="font-medium text-xs text-text">
                    Weekly Truth & Credibility Digest
                  </span>
                  <span className="text-[11px] text-text-muted">
                    Summarized reputation scores, citations, and network reach
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={weeklyDigest}
                    onChange={(e) => setWeeklyDigest(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-text after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent peer-checked:after:bg-on-accent" />
                </label>
              </div>
            </div>
          </section>

          {/* ==========================================================
              SECTION 4: SUBSCRIPTION & CREATOR TIER
              ========================================================== */}
          <section className="flex flex-col gap-2.5">
            <h3 className="font-heading font-bold text-sm text-text">
              Subscription & Billing
            </h3>
            <div className="relative overflow-hidden rounded-2xl bg-surface-container border border-border p-4 shadow-sm flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <SparklesIcon className="w-4 h-4 text-accent" />
                    <span className="font-heading font-bold text-sm text-text">
                      LXAPP Creator Tier
                    </span>
                  </div>
                  <span className="text-[11px] text-text-muted mt-0.5 block">
                    Pro Analyst Member · Renews Nov 14, 2026
                  </span>
                </div>
                <button
                  type="button"
                  className="px-3 py-1 rounded-full bg-surface-container-high hover:bg-surface-hover text-xs font-semibold text-text border border-border cursor-pointer transition-colors"
                >
                  Manage
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-[11px] text-text-muted">
                <div className="flex items-center gap-1.5">
                  <span className="text-verified font-bold">✓</span>
                  <span>Unlimited AI Verifications</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-verified font-bold">✓</span>
                  <span>Direct Reader Monetization</span>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom CTAs & App Info */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-2xl bg-like/10 hover:bg-like/20 text-like font-heading font-bold text-xs border border-like/20 transition-colors cursor-pointer"
            >
              <span>Log Out</span>
            </button>
            <span className="text-[11px] text-text-muted font-mono tracking-wide">
              LXAPP v2.4.0 (Build 8912)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
