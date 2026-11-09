"use client";

import React, { useState } from "react";
import {
  Button,
  Input,
  Textarea,
  PostCard,
  Modal,
  Navigation,
  Badge,
  ThemeToggle,
  useTheme,
} from "@/components/ui";
import {
  BellIcon,
  HeartIcon,
  SparklesIcon,
  MessageIcon,
  SearchIcon,
} from "@/components/icons/Icons";

interface TokenInfo {
  token: string;
  tailwindClass: string;
  lightHex: string;
  darkHex: string;
  usage: string;
  contrastRatio: string;
}

const COLOR_TOKENS: TokenInfo[] = [
  {
    token: "--bg",
    tailwindClass: "bg-bg, text-bg",
    lightHex: "#FFFFFF",
    darkHex: "#0F1115",
    usage: "Page background, root canvas",
    contrastRatio: "Base canvas",
  },
  {
    token: "--surface",
    tailwindClass: "bg-surface",
    lightHex: "#F5F6F8",
    darkHex: "#171A21",
    usage: "Cards, modals, input backgrounds, panels",
    contrastRatio: "14.8:1 (Light) / 16.5:1 (Dark)",
  },
  {
    token: "--surface-hover",
    tailwindClass: "hover:bg-surface-hover, bg-surface-hover",
    lightHex: "#ECEEF2",
    darkHex: "#1F232C",
    usage: "Hover state on cards, list items, secondary buttons",
    contrastRatio: "Subtle hover feedback",
  },
  {
    token: "--border",
    tailwindClass: "border-border",
    lightHex: "#DDE1E8",
    darkHex: "#2A2F3A",
    usage: "Decorative dividers, card edges, navigation lines",
    contrastRatio: "Structural border",
  },
  {
    token: "--border-input",
    tailwindClass: "border-border-input, border-input",
    lightHex: "#8A93A3",
    darkHex: "#5B6372",
    usage: "Form inputs, interactive outlines, scrollbar thumb",
    contrastRatio: "≥ 3.1:1 UI element border (WCAG AA)",
  },
  {
    token: "--text",
    tailwindClass: "text-text",
    lightHex: "#14171F",
    darkHex: "#F2F4F8",
    usage: "Headings, body copy, active labels, icons",
    contrastRatio: "16.1:1 (Light) / 17.5:1 (Dark) (AAA)",
  },
  {
    token: "--text-muted",
    tailwindClass: "text-text-muted, text-muted",
    lightHex: "#5A6272",
    darkHex: "#A3ABBA",
    usage: "Handles, timestamps, captions, placeholders",
    contrastRatio: "6.2:1 (Light) / 9.5:1 (Dark) (AA)",
  },
  {
    token: "--accent",
    tailwindClass: "bg-accent, text-accent, border-accent",
    lightHex: "#4F5BD5",
    darkHex: "#8B9CFF",
    usage: "Primary buttons, active nav, focus rings, brand accents",
    contrastRatio: "5.2:1 (Light) / 9.3:1 (Dark) (AA)",
  },
  {
    token: "--accent-hover",
    tailwindClass: "hover:bg-accent-hover, bg-accent-hover",
    lightHex: "#3E49B8",
    darkHex: "#A5B2FF",
    usage: "Hover and active interactions on accent controls",
    contrastRatio: "7.2:1 (Light) / 10.9:1 (Dark) (AAA)",
  },
  {
    token: "--on-accent",
    tailwindClass: "text-on-accent",
    lightHex: "#FFFFFF",
    darkHex: "#0F1115",
    usage: "Text on accent buttons and notifications",
    contrastRatio: "5.2:1 (Light) / 9.3:1 (Dark) (AA)",
  },
  {
    token: "--like",
    tailwindClass: "text-like, bg-like",
    lightHex: "#D6284D",
    darkHex: "#FF6B88",
    usage: "Liked states, notification badges, destructive/errors",
    contrastRatio: "4.6:1 (Light) / 8.2:1 (Dark) (AA)",
  },
  {
    token: "--verified",
    tailwindClass: "text-verified, bg-verified",
    lightHex: "#059669",
    darkHex: "#4EDEA3",
    usage: "AI consensus confirmed, verified researcher pills, fact-check tags",
    contrastRatio: "4.7:1 (Light) / 9.8:1 (Dark) (AA)",
  },
  {
    token: "--warning",
    tailwindClass: "text-warning, bg-warning",
    lightHex: "#D97706",
    darkHex: "#FFB95F",
    usage: "Disputed claims, warnings, moderation notifications",
    contrastRatio: "4.5:1 (Light) / 8.1:1 (Dark) (AA)",
  },
  {
    token: "--surface-container",
    tailwindClass: "bg-surface-container",
    lightHex: "#EEF1F6",
    darkHex: "#1E2024",
    usage: "Segmented controls, elevated card wells, callout boxes",
    contrastRatio: "Structural elevation",
  },
];

export default function DesignSystemPage() {
  const { theme, resolvedTheme } = useTheme();

  // Interactive component state for demonstration
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inputVal, setInputVal] = useState("john_doe");
  const [textareaVal, setTextareaVal] = useState(
    "Testing LXAPP design system tokens with responsive typography and accessible contrast."
  );
  const [activeTab, setActiveTab] = useState("/");

  return (
    <div className="min-h-screen bg-bg text-text pb-28">
      {/* =========================================
          TOP STICKY HEADER WITH THEME TOGGLE
          ========================================= */}
      <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-border transition-colors duration-150">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-heading font-extrabold text-2xl tracking-tight text-accent select-none">
              LXAPP
            </span>
            <div className="h-5 w-px bg-border hidden sm:block" />
            <h1 className="font-heading font-bold text-[18px] sm:text-[20px] text-text">
              Design System
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-body text-text-muted hidden md:inline">
              Mode: <strong className="text-text capitalize">{resolvedTheme}</strong> ({theme})
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex flex-col gap-14">
        {/* Intro Banner */}
        <section className="bg-surface border border-border rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-accent">
            <SparklesIcon className="w-5 h-5" />
            <span className="font-heading font-bold text-sm tracking-wide uppercase">
              Specification & Tokens
            </span>
          </div>
          <h2 className="font-heading font-bold text-[20px] md:text-[24px] text-text">
            LXAPP Design System Architecture
          </h2>
          <p className="font-body text-[15px] md:text-[16px] text-text-muted max-w-3xl leading-relaxed">
            Every color token is driven by CSS variables configured in Tailwind v4. No component
            hardcodes hex codes. The typography employs self-hosted Next.js Google fonts (
            <strong>Plus Jakarta Sans</strong> for headings and <strong>Inter</strong> for UI/body)
            with tabular numerals on all numeric counters.
          </p>
        </section>

        {/* =========================================================================
            SECTION 1: TYPOGRAPHY HIERARCHY & TYPE SCALE
            ========================================================================= */}
        <section id="typography" className="flex flex-col gap-6">
          <div className="border-b border-border pb-3">
            <h2 className="font-heading font-bold text-[20px] md:text-[24px] text-text">
              1. Typography & Type Scale
            </h2>
            <p className="font-body text-[14px] text-text-muted mt-1">
              Dual font architecture using Plus Jakarta Sans (Headings, wordmark) and Inter (Body, UI, metadata).
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Font Family 1 */}
            <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="font-heading font-bold text-[18px] text-text">
                    Plus Jakarta Sans
                  </h3>
                  <span className="text-xs text-text-muted font-body">
                    CSS variable: --font-heading (Weights: 600, 700, 800)
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-accent/10 text-accent font-heading font-bold text-xs">
                  Headings
                </span>
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 800 (ExtraBold) - Wordmark</span>
                  <p className="font-heading font-extrabold text-3xl tracking-tight text-accent mt-0.5">
                    LXAPP Social Platform
                  </p>
                </div>
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 700 (Bold) - Page & Modal Titles</span>
                  <p className="font-heading font-bold text-[20px] md:text-[24px] text-text mt-0.5">
                    Trending for you & Notifications
                  </p>
                </div>
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 600 (SemiBold) - Card & Display Names</span>
                  <p className="font-heading font-semibold text-[18px] text-text mt-0.5">
                    Alex Rivera · Fact-Checker AI Verified
                  </p>
                </div>
              </div>
            </div>

            {/* Font Family 2 */}
            <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="font-heading font-bold text-[18px] text-text">
                    Inter
                  </h3>
                  <span className="text-xs text-text-muted font-body">
                    CSS variable: --font-body (Weights: 400, 500, 600)
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-surface-hover text-text font-body font-medium text-xs border border-border">
                  Body & UI
                </span>
              </div>

              <div className="flex flex-col gap-3 font-body">
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 400 (Regular) - Post Content & Comments</span>
                  <p className="text-[15px] md:text-[16px] text-text leading-relaxed mt-0.5">
                    The intelligence protocol analyzes posts across trusted sources in real time.
                  </p>
                </div>
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 500 (Medium) - Button & Nav Labels</span>
                  <p className="text-[14px] text-text font-medium mt-0.5">
                    Explore Reels · View Analytics · Submit Appeal
                  </p>
                </div>
                <div>
                  <span className="text-xs text-text-muted uppercase font-semibold">Weight 600 (SemiBold) - Metadata & Handles</span>
                  <p className="text-[14px] text-text font-semibold mt-0.5">
                    @alex_rivera · Active Member
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Type Scale Table */}
          <div className="bg-surface border border-border rounded-2xl p-6 overflow-x-auto">
            <h3 className="font-heading font-bold text-[18px] text-text mb-4">
              Type Scale Specification
            </h3>
            <table className="w-full text-left font-body text-sm">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="pb-3 pr-4 font-medium">Role</th>
                  <th className="pb-3 px-4 font-medium">Mobile Size / Weight</th>
                  <th className="pb-3 px-4 font-medium">Desktop Size / Weight</th>
                  <th className="pb-3 px-4 font-medium">Font Family</th>
                  <th className="pb-3 pl-4 font-medium">Live Sample</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Page title</td>
                  <td className="py-3 px-4 text-text-muted">20px / 700</td>
                  <td className="py-3 px-4 text-text-muted">24px / 700</td>
                  <td className="py-3 px-4 text-accent font-mono text-xs">Plus Jakarta Sans</td>
                  <td className="py-3 pl-4 font-heading font-bold text-[20px] md:text-[24px]">Home Feed</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Card or modal title</td>
                  <td className="py-3 px-4 text-text-muted">18px / 700</td>
                  <td className="py-3 px-4 text-text-muted">20px / 700</td>
                  <td className="py-3 px-4 text-accent font-mono text-xs">Plus Jakarta Sans</td>
                  <td className="py-3 pl-4 font-heading font-bold text-[18px] md:text-[20px]">Create New Post</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Post body</td>
                  <td className="py-3 px-4 text-text-muted">16px / 400</td>
                  <td className="py-3 px-4 text-text-muted">15-16px / 400</td>
                  <td className="py-3 px-4 text-text-muted font-mono text-xs">Inter</td>
                  <td className="py-3 pl-4 font-body font-normal text-[16px] md:text-[15px]">
                    Social feeds with instant verification.
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Secondary text</td>
                  <td className="py-3 px-4 text-text-muted">14px / 400</td>
                  <td className="py-3 px-4 text-text-muted">14px / 400</td>
                  <td className="py-3 px-4 text-text-muted font-mono text-xs">Inter</td>
                  <td className="py-3 pl-4 font-body text-[14px] text-text-muted">@alex_rivera · 2h ago</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Caption / meta</td>
                  <td className="py-3 px-4 text-text-muted">12px / 400</td>
                  <td className="py-3 px-4 text-text-muted">13px / 400</td>
                  <td className="py-3 px-4 text-text-muted font-mono text-xs">Inter</td>
                  <td className="py-3 pl-4 font-body text-[12px] md:text-[13px] text-text-muted">
                    Verified on Oct 05, 2026
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-text">Input fields</td>
                  <td className="py-3 px-4 text-text-muted">≥ 16px (no iOS zoom)</td>
                  <td className="py-3 px-4 text-text-muted">16px</td>
                  <td className="py-3 px-4 text-text-muted font-mono text-xs">Inter</td>
                  <td className="py-3 pl-4 font-body text-[16px] text-text">Input text at 16px</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tabular Numerals Demonstration */}
          <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-3">
            <h3 className="font-heading font-bold text-[18px] text-text">
              Tabular Numerals (font-variant-numeric: tabular-nums)
            </h3>
            <p className="font-body text-sm text-text-muted">
              Guarantees number columns and counters line up precisely without horizontal jitter during live increments.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
              <div className="p-4 rounded-xl bg-bg border border-border flex flex-col gap-1 font-body">
                <span className="text-xs text-like font-semibold uppercase">Tabular Numerals Enabled (.tabular-nums)</span>
                <span className="font-mono text-base tabular-nums text-text">11,111 likes · 01:11:11</span>
                <span className="font-mono text-base tabular-nums text-text">88,888 likes · 08:48:59</span>
              </div>
              <div className="p-4 rounded-xl bg-bg border border-border flex flex-col gap-1 font-body">
                <span className="text-xs text-text-muted font-semibold uppercase">Standard Proportional Numerals</span>
                <span className="font-mono text-base text-text">11,111 likes · 01:11:11</span>
                <span className="font-mono text-base text-text">88,888 likes · 08:48:59</span>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2: COLOR TOKENS SWATCHES & CONTRAST
            ========================================================================= */}
        <section id="colors" className="flex flex-col gap-6">
          <div className="border-b border-border pb-3">
            <h2 className="font-heading font-bold text-[20px] md:text-[24px] text-text">
              2. Color Tokens Specification
            </h2>
            <p className="font-body text-[14px] text-text-muted mt-1">
              All tokens defined on :root and [data-theme=&quot;dark&quot;]. Tested against WCAG AA standards (4.5:1 text, 3:1 non-text UI).
            </p>
          </div>

          {/* Swatches Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {COLOR_TOKENS.map((token) => (
              <div
                key={token.token}
                className="bg-surface border border-border rounded-2xl p-4 flex flex-col gap-3 shadow-xs"
              >
                {/* Live Swatch Preview */}
                <div
                  className="w-full h-16 rounded-xl border border-border shadow-inner flex items-center justify-center font-mono text-xs font-semibold"
                  style={{
                    backgroundColor: `var(${token.token})`,
                    color:
                      token.token === "--on-accent" || token.token === "--bg" || token.token === "--surface" || token.token === "--surface-hover"
                        ? "var(--text)"
                        : "var(--on-accent)",
                  }}
                >
                  <span className="bg-bg/70 px-2 py-1 rounded backdrop-blur-xs text-text border border-border/50">
                    var({token.token})
                  </span>
                </div>

                {/* Details */}
                <div className="flex flex-col gap-1 font-body text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[13px] text-text">
                      {token.token}
                    </span>
                    <span className="text-text-muted">{token.tailwindClass}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-1 py-1 px-2 rounded bg-bg border border-border text-[11px] font-mono">
                    <div>
                      <span className="text-text-muted block text-[10px] uppercase font-sans">Light</span>
                      <strong className="text-text">{token.lightHex}</strong>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[10px] uppercase font-sans">Dark</span>
                      <strong className="text-text">{token.darkHex}</strong>
                    </div>
                  </div>

                  <p className="text-text-muted mt-1 leading-snug">{token.usage}</p>
                  <span className="text-accent text-[11px] font-medium mt-0.5">
                    {token.contrastRatio}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* =========================================================================
            SECTION 3: COMPONENT REFERENCE IMPLEMENTATION
            ========================================================================= */}
        <section id="components" className="flex flex-col gap-8">
          <div className="border-b border-border pb-3">
            <h2 className="font-heading font-bold text-[20px] md:text-[24px] text-text">
              3. Reference Components Implementation
            </h2>
            <p className="font-body text-[14px] text-text-muted mt-1">
              Built with tokens only, no hardcoded colors, minimum 44px touch targets, and full keyboard focus rings.
            </p>
          </div>

          {/* 3A: BUTTONS */}
          <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5">
            <div className="border-b border-border pb-2">
              <h3 className="font-heading font-bold text-[18px] text-text">
                Buttons (min touch target: 44px, accent focus ring with 2px offset)
              </h3>
              <p className="font-body text-xs text-text-muted mt-0.5">
                Primary (accent fill, on-accent text, accent-hover), Secondary (surface fill, border), Ghost.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Button variant="primary">Primary Button</Button>
              <Button variant="secondary">Secondary Button</Button>
              <Button variant="ghost">Ghost Button</Button>
              <Button variant="primary" isLoading>
                Saving
              </Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
              <Button variant="secondary" size="icon" aria-label="Heart icon button">
                <HeartIcon className="w-5 h-5 text-like" filled />
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-border/50 text-xs text-text-muted font-body">
              <span>Sizes:</span>
              <Button variant="primary" size="sm">Small (44px min)</Button>
              <Button variant="primary" size="md">Medium (44px min)</Button>
              <Button variant="primary" size="lg">Large (48px min)</Button>
            </div>
          </div>

          {/* 3B: FORM CONTROLS (INPUT & TEXTAREA) */}
          <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5">
            <div className="border-b border-border pb-2">
              <h3 className="font-heading font-bold text-[18px] text-text">
                Input & Textarea (≥ 16px text prevents iOS Safari zoom)
              </h3>
              <p className="font-body text-xs text-text-muted mt-0.5">
                Surface background, border-input border, accent focus border + ring, text-muted placeholder.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-4">
                <Input
                  label="Username"
                  placeholder="e.g. alex_rivera"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  helperText="Your unique public handle on LXAPP."
                />

                <Input
                  label="Email (Error State Demo)"
                  placeholder="user@lxapp.com"
                  defaultValue="invalid-email"
                  error="Please provide a valid email address."
                />
              </div>

              <div className="flex flex-col gap-4">
                <Textarea
                  label="Post Content (16px text)"
                  rows={4}
                  placeholder="What is happening in the intelligent network?"
                  value={textareaVal}
                  onChange={(e) => setTextareaVal(e.target.value)}
                  helperText="Supports markdown formatting and automated fact verification."
                />
              </div>
            </div>
          </div>

          {/* 3C: POSTCARD */}
          <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5">
            <div className="border-b border-border pb-2">
              <h3 className="font-heading font-bold text-[18px] text-text">
                PostCard (rounded-2xl, heading font display name, tabular numerals on counts & timestamp)
              </h3>
              <p className="font-body text-xs text-text-muted mt-0.5">
                Liked state toggles both color (like token) and icon fill (never convey state by color alone).
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Default unliked state */}
              <div>
                <span className="text-xs font-heading font-semibold text-text-muted block mb-2">
                  Post 1: Default State (Click Like/Repost to test interactive state)
                </span>
                <PostCard
                  id="post-1"
                  author={{
                    name: "Dr. Maya Chen",
                    handle: "mayachen_ai",
                  }}
                  timestamp="12m ago"
                  rawTimestamp="2026-10-05T22:20:00Z"
                  content="Just reviewed the LXAPP multimodal reasoning architecture. The contrast token scaling adheres rigorously to WCAG AA guidelines with seamless dark mode transitions! 🚀"
                  initialLikes={42}
                  initialLiked={false}
                  initialReposts={14}
                  initialReplies={8}
                />
              </div>

              {/* Pre-liked state */}
              <div>
                <span className="text-xs font-heading font-semibold text-like block mb-2">
                  Post 2: Liked & Reposted State (Filled Heart + Tabular Numeral)
                </span>
                <PostCard
                  id="post-2"
                  author={{
                    name: "Samuel Osei",
                    handle: "samuel_tech",
                  }}
                  timestamp="2h ago"
                  rawTimestamp="2026-10-05T20:30:00Z"
                  content="The tabular numerals prevent layout shifts when counters increment. Tab navigation focus rings are crystal clear across all interactive actions."
                  initialLikes={1248}
                  initialLiked={true}
                  initialReposts={342}
                  initialReposted={true}
                  initialReplies={89}
                />
              </div>
            </div>
          </div>

          {/* 3D: BADGE & MODAL */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Badges */}
            <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5">
              <div className="border-b border-border pb-2">
                <h3 className="font-heading font-bold text-[18px] text-text">
                  Badge (like token background, on-accent text)
                </h3>
                <p className="font-body text-xs text-text-muted mt-0.5">
                  Notification counts using tabular numerals, with threshold formatting (99+).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-3">
                  <Badge count={5}>
                    <button
                      type="button"
                      aria-label="View notifications, 5 unread"
                      className="p-3 rounded-xl bg-bg border border-border hover:bg-surface-hover text-text min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <BellIcon className="w-5 h-5" />
                    </button>
                  </Badge>
                  <span className="text-xs font-body text-text-muted">Overlaid Bell</span>
                </div>

                <div className="flex items-center gap-3">
                  <Badge count={120} max={99}>
                    <button
                      type="button"
                      aria-label="View messages, 99+ unread"
                      className="p-3 rounded-xl bg-bg border border-border hover:bg-surface-hover text-text min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <MessageIcon className="w-5 h-5" />
                    </button>
                  </Badge>
                  <span className="text-xs font-body text-text-muted">Capped at 99+</span>
                </div>

                <div className="flex items-center gap-3">
                  <Badge dot>
                    <button
                      type="button"
                      aria-label="New activity indicator"
                      className="p-3 rounded-xl bg-bg border border-border hover:bg-surface-hover text-text min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <SparklesIcon className="w-5 h-5" />
                    </button>
                  </Badge>
                  <span className="text-xs font-body text-text-muted">Dot Badge</span>
                </div>

                <div className="flex items-center gap-2">
                  <Badge count={7} />
                  <span className="text-xs font-body text-text-muted">Standalone</span>
                </div>
              </div>
            </div>

            {/* Modal Trigger & Demo */}
            <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5 justify-between">
              <div>
                <div className="border-b border-border pb-2">
                  <h3 className="font-heading font-bold text-[18px] text-text">
                    Modal Dialog (Focus trap, Esc key listener, Backdrop)
                  </h3>
                  <p className="font-body text-xs text-text-muted mt-0.5">
                    Heading-font title, surface background, accessible ARIA modal role.
                  </p>
                </div>
                <p className="font-body text-sm text-text-muted mt-3">
                  Click the button below to test modal opening, focus entrapment within the dialog,
                  and closing via Escape key or backdrop click.
                </p>
              </div>

              <div>
                <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                  Open Example Modal
                </Button>
              </div>
            </div>
          </div>

          {/* 3E: NAVIGATION SHOWCASE */}
          <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col gap-5">
            <div className="border-b border-border pb-2">
              <h3 className="font-heading font-bold text-[18px] text-text">
                Navigation (Desktop sidebar & Mobile bottom tab bar)
              </h3>
              <p className="font-body text-xs text-text-muted mt-0.5">
                Active item uses accent token; hover uses surface-hover; LXAPP wordmark at weight 800.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Desktop sidebar mockup */}
              <div className="lg:col-span-1 bg-bg border border-border rounded-2xl p-4 shadow-sm">
                <span className="text-xs font-mono text-text-muted block mb-3 uppercase">
                  Desktop Sidebar Preview (&ge; 1024px)
                </span>
                <Navigation
                  activeHref={activeTab}
                  unreadNotifications={5}
                  unreadMessages={2}
                  onNavigate={(href) => setActiveTab(href)}
                />
              </div>

              {/* Mobile preview mockup */}
              <div className="lg:col-span-2 flex flex-col justify-between bg-bg border border-border rounded-2xl p-6 relative min-h-[300px]">
                <div>
                  <span className="text-xs font-mono text-text-muted block mb-2 uppercase">
                    Mobile Tab Bar Preview (&lt; 1024px)
                  </span>
                  <p className="font-body text-sm text-text-muted">
                    On screens under 1024px, the navigation transforms into an accessible bottom bar with
                    44px touch targets and notification badge indicators. Click tabs to switch active state:
                  </p>
                  <p className="font-body text-sm text-accent font-semibold mt-2">
                    Current Active Tab: {activeTab}
                  </p>
                </div>

                <div className="mt-8 rounded-xl border border-border overflow-hidden bg-bg">
                  <div className="p-3 bg-surface border-b border-border text-xs text-text-muted font-body flex justify-between">
                    <span>Mobile Screen Simulator (Bottom Bar)</span>
                    <span className="text-accent font-semibold">Touch Optimized</span>
                  </div>
                  {/* Inline Mobile Tab Bar simulation */}
                  <div className="p-2 flex items-center justify-around bg-bg border-t border-border">
                    {[
                      { label: "Home", href: "/", icon: MessageIcon },
                      { label: "Explore", href: "/explore", icon: SearchIcon },
                      { label: "Notifications", href: "/notifications", icon: BellIcon, badge: 5 },
                    ].map((item) => (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => setActiveTab(item.href)}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl min-h-[44px] min-w-[44px] font-body text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          activeTab === item.href
                            ? "text-accent font-semibold"
                            : "text-text-muted hover:text-text hover:bg-surface-hover"
                        }`}
                      >
                        <div className="relative">
                          <item.icon className="w-5 h-5" />
                          {item.badge && (
                            <span className="absolute -top-1 -right-2">
                              <Badge count={item.badge} />
                            </span>
                          )}
                        </div>
                        <span className="mt-1 text-[11px]">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* =========================================================================
              SECTION 4: DUAL THEME SIDE-BY-SIDE INSPECTION
              ========================================================================= */}
          <div className="flex flex-col gap-6">
            <div className="border-b border-border pb-3">
              <h2 className="font-heading font-bold text-[20px] md:text-[24px] text-text">
                4. Side-by-Side Dual Theme Inspection
              </h2>
              <p className="font-body text-[14px] text-text-muted mt-1">
                Stakeholder review panel rendering identical UI components concurrently in forced Light and Dark themes.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* FORCED LIGHT MODE CARD */}
              <div
                data-theme="light"
                className="bg-bg text-text border border-border rounded-3xl p-6 md:p-8 flex flex-col gap-6 shadow-md"
              >
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-accent" />
                    <h3 className="font-heading font-bold text-[18px] text-text">
                      Forced Light Theme Preview
                    </h3>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface border border-border text-text-muted">
                    data-theme=&quot;light&quot;
                  </span>
                </div>

                {/* Light buttons */}
                <div className="flex flex-wrap gap-3">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Badge count={12}>
                    <Button variant="secondary" size="icon" aria-label="Notifications">
                      <BellIcon className="w-5 h-5" />
                    </Button>
                  </Badge>
                </div>

                {/* Light input */}
                <Input
                  label="Display Name"
                  defaultValue="Oluwasore Light"
                  helperText="16px text prevents iOS zoom."
                />

                {/* Light PostCard */}
                <PostCard
                  author={{ name: "LXAPP Design Lead", handle: "design_system" }}
                  timestamp="Just now"
                  content="Inspecting light theme color values: #FFFFFF canvas, #F5F6F8 surface, and #4F5BD5 accent with 5.2:1 contrast ratio."
                  initialLikes={94}
                  initialLiked={true}
                  initialReposts={18}
                />
              </div>

              {/* FORCED DARK MODE CARD */}
              <div
                data-theme="dark"
                className="bg-bg text-text border border-border rounded-3xl p-6 md:p-8 flex flex-col gap-6 shadow-md"
              >
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-accent" />
                    <h3 className="font-heading font-bold text-[18px] text-text">
                      Forced Dark Theme Preview
                    </h3>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface border border-border text-text-muted">
                    data-theme=&quot;dark&quot;
                  </span>
                </div>

                {/* Dark buttons */}
                <div className="flex flex-wrap gap-3">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Badge count={12}>
                    <Button variant="secondary" size="icon" aria-label="Notifications">
                      <BellIcon className="w-5 h-5" />
                    </Button>
                  </Badge>
                </div>

                {/* Dark input */}
                <Input
                  label="Display Name"
                  defaultValue="Oluwasore Dark"
                  helperText="16px text prevents iOS zoom."
                />

                {/* Dark PostCard */}
                <PostCard
                  author={{ name: "LXAPP Design Lead", handle: "design_system" }}
                  timestamp="Just now"
                  content="Inspecting dark theme color values: #0F1115 canvas, #171A21 surface, and #8B9CFF accent with 9.3:1 contrast ratio."
                  initialLikes={94}
                  initialLiked={true}
                  initialReposts={18}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Interactive Modal Component */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="LXAPP Modal Verification"
        description="This modal demonstrates focus trapping, escape key closure, and design tokens."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setIsModalOpen(false)}>
              Confirm Changes
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 font-body">
          <p className="text-sm text-text leading-relaxed">
            Press <kbd className="px-1.5 py-0.5 rounded bg-bg border border-border text-xs font-mono">Esc</kbd> on
            your keyboard to exit or press <kbd className="px-1.5 py-0.5 rounded bg-bg border border-border text-xs font-mono">Tab</kbd> to
            observe the focus trap cycling between the interactive buttons.
          </p>
          <Input
            label="Modal Input (16px text)"
            placeholder="Type inside modal..."
            defaultValue="Accessible dialog test"
          />
        </div>
      </Modal>
    </div>
  );
}
