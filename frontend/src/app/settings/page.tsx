"use client";

import React from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/context/AuthContext";
import { useTheme, Theme } from "@/context/ThemeContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Button";
import {
  SettingsIcon,
  SparklesIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/icons/Icons";

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();

  const themeOptions: {
    value: Theme;
    title: string;
    description: string;
    icon: string;
  }[] = [
    {
      value: "light",
      title: "Light Mode",
      description: "Crisp white canvas (#FFFFFF) with high contrast text.",
      icon: "☀️",
    },
    {
      value: "dark",
      title: "Dark Mode",
      description: "Sleek dark canvas (#0F1115) with soft glowing accents.",
      icon: "🌙",
    },
    {
      value: "system",
      title: "System Preference",
      description: `Automatically syncs with your operating system preference (currently: ${resolvedTheme}).`,
      icon: "💻",
    },
  ];

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen bg-bg text-text font-body p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto gap-8 transition-colors duration-150">
        {/* Header */}
        <div className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-accent/15 border border-border flex items-center justify-center text-accent">
              <SettingsIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-heading font-bold text-2xl text-text">
                Settings & Preferences
              </h1>
              <p className="text-xs text-text-muted mt-0.5">
                Customize your display theme, account privacy, and experience.
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 1: APPEARANCE & THEME */}
        <section className="bg-surface border border-border rounded-3xl p-6 flex flex-col gap-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-text">
                Appearance & Theme
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Select whether LXAPP is displayed in Light mode, Dark mode, or follows your system.
              </p>
            </div>
            <ThemeToggle showLabels={false} />
          </div>

          {/* Theme Option Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {themeOptions.map((opt) => {
              const isSelected = theme === opt.value;

              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTheme(opt.value)}
                  className={`p-4 rounded-2xl border text-left flex flex-col gap-2.5 transition-all cursor-pointer min-h-[110px] ${
                    isSelected
                      ? "border-accent bg-accent/10 text-accent font-semibold ring-2 ring-accent shadow-xs"
                      : "border-border bg-bg hover:bg-surface-hover text-text"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{opt.icon}</span>
                    {isSelected && (
                      <span className="text-[10px] px-2 py-0.5 bg-accent text-on-accent font-bold rounded-full uppercase tracking-wider">
                        Active
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold font-heading">{opt.title}</h3>
                    <p className="text-[11px] text-text-muted mt-0.5 leading-snug">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-bg border border-border text-xs text-text-muted">
            <span>Currently Active Appearance:</span>
            <span className="font-mono font-bold uppercase text-accent">
              {theme} mode ({resolvedTheme})
            </span>
          </div>
        </section>

        {/* SECTION 2: ACCOUNT QUICK LINKS */}
        <section className="bg-surface border border-border rounded-3xl p-6 flex flex-col gap-4 shadow-xs">
          <h2 className="font-heading font-bold text-lg text-text border-b border-border pb-3">
            Account & Security
          </h2>

          <div className="flex flex-col divide-y divide-border/60 text-sm">
            {user?.username && (
              <div className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserIcon className="w-5 h-5 text-accent" />
                  <div>
                    <p className="font-medium text-text">Profile Page</p>
                    <p className="text-xs text-text-muted">Manage your avatar, bio, and handle</p>
                  </div>
                </div>
                <Link href={`/profile/${user.username}`}>
                  <Button variant="secondary" size="sm">
                    View Profile
                  </Button>
                </Link>
              </div>
            )}

            <div className="py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShieldCheckIcon className="w-5 h-5 text-accent" />
                <div>
                  <p className="font-medium text-text">AI Verification Guidelines</p>
                  <p className="text-xs text-text-muted">Learn how fact-checking algorithms operate</p>
                </div>
              </div>
              <Link href="/fact-check">
                <Button variant="secondary" size="sm">
                  Learn More
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 3: DESIGN SYSTEM DIRECT LINK */}
        <section className="bg-surface border border-border rounded-3xl p-6 flex items-center justify-between gap-4 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-4 h-4 text-accent" />
              <h2 className="font-heading font-bold text-base text-text">
                LXAPP Design System
              </h2>
            </div>
            <p className="text-xs text-text-muted mt-1 max-w-sm">
              Review full token specifications, color swatches, typography scale, and components in both themes.
            </p>
          </div>

          <Link href="/design-system">
            <Button variant="primary" size="sm">
              Inspect Tokens 🎨
            </Button>
          </Link>
        </section>
      </div>
    </AppLayout>
  );
}
