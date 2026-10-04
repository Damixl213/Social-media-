"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { EyeIcon, EyeOffIcon } from "@/components/icons/Icons";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUsername = searchParams.get("username") || "";

  const [username, setUsername] = useState(initialUsername);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialUsername) setUsername(initialUsername);
  }, [initialUsername]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !otp.trim() || !newPassword.trim()) {
      setError("Please fill in all fields.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await api.post("/users/password-reset/confirm/", {
        username: username.trim(),
        otp: otp.trim(),
        new_password: newPassword.trim(),
      });

      if (res.ok) {
        setMessage("Password reset successfully! Redirecting to login...");
        setTimeout(() => router.push("/login"), 2000);
      } else {
        setError(res.error || "Password reset failed. Check your OTP code.");
      }
    } catch {
      setError("Server connection error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl animate-fade-in flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-2">
        <h1 className="text-2xl font-bold text-white">Enter New Password</h1>
        <p className="text-xs text-slate-400">
          Enter the 6-digit OTP code sent to your email and your new password.
        </p>
      </div>

      <form onSubmit={handleReset} className="flex flex-col gap-4">
        <div>
          <label className="text-xs font-semibold text-slate-400 block mb-1">Username / Email</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full px-4 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-cyan-400"
            placeholder="Username or email"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-400 block mb-1">OTP Code</label>
          <input
            type="text"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
            className="w-full px-4 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white font-mono tracking-widest outline-none focus:border-cyan-400"
            placeholder="123456"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-400 block mb-1">New Password</label>
          <div className="relative flex items-center">
            <input
              type={showPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="w-full pl-4 pr-12 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-cyan-400"
              placeholder="Minimum 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 p-1.5 text-slate-400 hover:text-cyan-400 transition rounded-xl"
              title={showPassword ? "Hide password" : "Peek password"}
            >
              {showPassword ? (
                <EyeOffIcon className="w-5 h-5" />
              ) : (
                <EyeIcon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-red-400 bg-red-500/10 p-3 rounded-2xl border border-red-500/20">{error}</p>}
        {message && <p className="text-xs text-emerald-300 bg-emerald-500/10 p-3 rounded-2xl border border-emerald-500/20">{message}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 mt-2 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-sm rounded-2xl transition"
        >
          {loading ? "Updating Password..." : "Update Password"}
        </button>
      </form>

      <div className="text-center text-xs text-slate-400 pt-2 border-t border-white/5">
        <Link href="/login" className="hover:text-white transition">
          &larr; Back to Login
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-16 flex items-center justify-center">
      <Suspense fallback={<div className="text-white">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
