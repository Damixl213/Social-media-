"use client";

import React from "react";
import { useAuth } from "@/context/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import Feed from "@/components/Feed";

export default function HomePage() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Render the LXAPP social feed inside the standard 3-column app layout (matching Stitch home_feed)
  return (
    <AppLayout>
      <Feed />
    </AppLayout>
  );
}
