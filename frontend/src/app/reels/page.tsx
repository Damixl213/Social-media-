"use client";

import React from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import ReelsFeed from "@/components/ReelsFeed";
import { ReelsIcon } from "@/components/icons/Icons";

export default function ReelsPage() {
  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 glass-header flex items-center gap-2 px-4 py-3.5 border-b border-white/10">
          <ReelsIcon className="w-5 h-5 text-purple-400" />
          <h1 className="font-bold text-lg text-white">Reels & Shorts</h1>
        </header>
        <ReelsFeed />
      </div>
    </AppLayout>
  );
}