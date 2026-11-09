"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { ShieldCheckIcon, AlertCircleIcon, CheckCircleIcon } from "@/components/icons/Icons";

export default function AccountAppealPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) {
      setError("Please provide your email address and an explanation message.");
      return;
    }

    setLoading(true);
    setError("");

    const res = await api.post("/users/appeals/submit/", {
      email: email.trim(),
      username: username.trim(),
      message: message.trim(),
    });

    setLoading(false);

    if (res.ok) {
      setSubmitted(true);
    } else {
      setError(res.error || "Failed to submit appeal. Please try again.");
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg glass-panel rounded-3xl border border-white/10 p-6 sm:p-8 shadow-2xl animate-fade-in flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
            <ShieldCheckIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Account Reactivation Appeal</h1>
            <p className="text-xs text-slate-400">Request review if your account was deactivated</p>
          </div>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center justify-center text-center p-6 gap-3 animate-fade-in">
            <CheckCircleIcon className="w-14 h-14 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">Appeal Submitted Successfully</h2>
            <p className="text-xs text-slate-300 max-w-sm leading-relaxed">
              Our moderation team will review your account details. If approved, your account and any groups you created will be automatically reactivated.
            </p>
            <Link
              href="/login"
              className="mt-4 px-6 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition"
            >
              Return to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && (
              <div className="p-3 bg-red-950/50 border border-red-500/30 rounded-2xl text-xs text-red-300 flex items-center gap-2">
                <AlertCircleIcon className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">
                Account Email Address (Required)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@example.com"
                className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">
                Account Username (Optional)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. alex_creator"
                className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">
                Reason for Appeal / Explanation (Required)
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                rows={4}
                placeholder="Please explain why your account should be reactivated..."
                className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim() || !message.trim()}
              className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 disabled:opacity-50 text-slate-950 font-black text-sm rounded-xl shadow-lg transition"
            >
              {loading ? "Submitting Appeal..." : "Submit Reactivation Appeal"}
            </button>

            <div className="text-center pt-2">
              <Link href="/login" className="text-xs text-slate-400 hover:text-cyan-400 transition">
                &larr; Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
