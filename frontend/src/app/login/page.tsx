"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SparklesIcon, EyeIcon, EyeOffIcon } from "@/components/icons/Icons";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await api.post("/token/", {
        username: username.trim(),
        password,
      });

      if (res.ok && res.data?.access) {
        await login(res.data.access, res.data.refresh);
        router.push("/");
      } else {
        setError(res.error || "Invalid username or password.");
      }
    } catch {
      setError("Network connection error. Is the backend server running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-16 flex items-center justify-center">
      <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl animate-fade-in flex flex-col gap-6">
        {/* Brand Icon */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-[2px] shadow-lg shadow-cyan-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center font-extrabold text-cyan-400 text-xl">
              LX
            </div>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Welcome back to LXapp</h1>
          <p className="text-xs text-slate-400">Sign in to connect, create, and fact-check</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Username</label>
            <input
              type="text"
              name="username"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 transition"
              placeholder="e.g. alex24"
              autoFocus
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Password</label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-4 pr-12 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 transition"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 p-1.5 text-slate-400 hover:text-cyan-400 transition rounded-xl"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOffIcon className="w-5 h-5" />
                ) : (
                  <EyeIcon className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 p-3 rounded-2xl border border-red-500/20">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-lg shadow-cyan-500/25 transition hover:scale-[1.02] active:scale-100"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/5">
          <Link href="/forgot-password" className="hover:text-cyan-400 transition">
            Forgot password?
          </Link>
          <Link href="/register" className="text-cyan-400 font-semibold hover:underline">
            Create an account
          </Link>
        </div>

        <div className="text-center pt-1">
          <Link href="/appeal" className="text-[11px] text-amber-400 hover:underline">
            Account deactivated? Submit an appeal
          </Link>
        </div>
      </div>
    </main>
  );
}
