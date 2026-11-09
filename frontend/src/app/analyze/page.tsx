"use client";

import React from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import ImageAnalysis from "@/components/ImageAnalysis";

export default function AnalyzePage() {
  return (
    <AppLayout>
      <div className="flex-1 w-full max-w-4xl mx-auto px-4 py-8">
        <ImageAnalysis />
      </div>
    </AppLayout>
  );
}
