"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError("Please enter your username or email.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await api.post("/users/password-reset/request/", {
        username: username.trim(),
      });

      if (res.ok) {
        setMessage("Recovery OTP sent! Check your inbox or console.");
        setTimeout(() => {
          router.push(`/reset-password?username=${encodeURIComponent(username.trim())}`);
        }, 1500);
      } else {
        setError(res.error || "Failed to send OTP.");
      }
    } catch {
      setError("Server connection error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-16 flex items-center justify-center">
      <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl animate-fade-in flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-2">
          <h1 className="text-2xl font-bold text-white">Reset your password</h1>
          <p className="text-xs text-slate-400">
            Enter your username or registered email to receive a 6-digit OTP code.
          </p>
        </div>

        <form onSubmit={sendOtp} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Username / Email</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full px-4 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-cyan-400"
              placeholder="e.g. alex24 or alex@domain.com"
              autoFocus
            />
          </div>

          {error && <p className="text-xs text-red-400 bg-red-500/10 p-3 rounded-2xl border border-red-500/20">{error}</p>}
          {message && <p className="text-xs text-cyan-300 bg-cyan-500/10 p-3 rounded-2xl border border-cyan-500/20">{message}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-sm rounded-2xl transition"
          >
            {loading ? "Sending OTP..." : "Send Recovery OTP"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/5">
          <Link href="/login" className="hover:text-white transition">
            &larr; Back to Login
          </Link>
          <Link href="/reset-password" className="text-cyan-400 font-semibold hover:underline">
            Already have OTP?
          </Link>
        </div>
      </div>
    </main>
  );
}
