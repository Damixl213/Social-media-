"use client";

import React from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import ReelsFeed from "@/components/ReelsFeed";
import { ReelsIcon, SparklesIcon } from "@/components/icons/Icons";

export default function ReelsPage() {
  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen bg-bg text-text font-body">
        {/* Stitch Header */}
        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-md flex items-center justify-between px-4 py-3 border-b border-border transition-colors duration-150">
          <div className="flex items-center gap-2">
            <ReelsIcon className="w-5 h-5 text-accent" />
            <h1 className="font-heading font-extrabold text-lg text-text">Reels &amp; Visual Shorts</h1>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-verified/15 text-verified text-xs font-semibold">
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>AI Verified Streams</span>
          </div>
        </header>

        <ReelsFeed />
      </div>
    </AppLayout>
  );
}