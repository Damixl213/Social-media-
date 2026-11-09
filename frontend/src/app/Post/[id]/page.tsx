"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import PostCard, { PostType } from "@/components/PostCard";
import { api } from "@/lib/api";

export default function PostDetailPage() {
  const params = useParams() as { id: string };
  const id = params?.id;
  const router = useRouter();

  const [post, setPost] = useState<PostType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;

    async function loadPost() {
      setLoading(true);
      const res = await api.get<any>("/posts/");
      setLoading(false);

      if (res.ok && res.data) {
        const list: PostType[] = Array.isArray(res.data) ? res.data : res.data.results || [];
        const found = list.find((p) => String(p.id) === String(id));
        if (found) {
          setPost(found);
        } else {
          setError("Post not found or has been deleted.");
        }
      } else {
        setError("Could not load post.");
      }
    }
    loadPost();
  }, [id]);

  return (
    <AppLayout>
      <div className="flex flex-col min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-20 glass-header p-4 border-b border-white/10 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition"
          >
            &larr;
          </button>
          <h1 className="font-bold text-lg text-white">Post</h1>
        </header>

        {/* Post View */}
        <div className="flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="p-12 text-center text-slate-400">
              <p className="text-sm text-red-400">{error}</p>
              <button
                onClick={() => router.push("/")}
                className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl"
              >
                Go to Feed
              </button>
            </div>
          ) : post ? (
            <PostCard
              post={post}
              onDeleted={() => router.push("/")}
            />
          ) : null}
        </div>
      </div>
    </AppLayout>
  );
}