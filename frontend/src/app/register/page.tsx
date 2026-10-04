"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  SparklesIcon,
  ShieldCheckIcon,
  ReelsIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleIcon,
  UserIcon,
} from "@/components/icons/Icons";

const AVAILABLE_INTERESTS = [
  { id: "ai_tech", name: "🤖 AI & Tech" },
  { id: "comedy", name: "😂 Comedy & Memes" },
  { id: "gaming", name: "🎮 Gaming & Esports" },
  { id: "music", name: "🎵 Music & Audio" },
  { id: "news", name: "📰 World News" },
  { id: "art_design", name: "🎨 Art & Design" },
  { id: "fitness", name: "💪 Fitness & Health" },
  { id: "crypto", name: "⚡ Crypto & Web3" },
  { id: "science", name: "🔬 Science & Nature" },
  { id: "lifestyle", name: "✨ Lifestyle & Fashion" },
  { id: "movies", name: "🎬 Movies & Cinema" },
  { id: "food", name: "🍕 Food & Cooking" },
];

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuth();

  // Wizard Step (1: Birthday, 2: Account/Credentials, 3: Profile/Phone, 4: Feed Interests)
  const [step, setStep] = useState<number>(1);
  const totalSteps = 4;

  // Form Fields
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [gender, setGender] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [isPrivateAccount, setIsPrivateAccount] = useState(false);

  // Visibility Toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Progress percentage calculation
  const progressPercent = useMemo(() => {
    return Math.round((step / totalSteps) * 100);
  }, [step]);

  const passwordMismatch = useMemo(() => {
    if (!confirmPassword) return false;
    return password !== confirmPassword;
  }, [password, confirmPassword]);

  // Step 1 Validation (Age / Birthday)
  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateOfBirth) {
      setError("Please select your date of birth to continue.");
      return;
    }

    // Check age >= 13
    const birth = new Date(dateOfBirth);
    const now = new Date();
    const ageDiff = now.getFullYear() - birth.getFullYear();
    if (ageDiff < 13) {
      setError("You must be at least 13 years old to use LXapp.");
      return;
    }

    setError("");
    setStep(2);
  };

  // Step 2 Validation (Credentials)
  const handleStep2Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill in all required account fields.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setStep(3);
  };

  // Final Registration Submission
  const handleCompleteRegistration = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await api.post("/users/register/", {
        username: username.trim(),
        email: email.trim(),
        password,
        password2: confirmPassword,
        date_of_birth: dateOfBirth || null,
        gender: gender || "",
        phone_number: phoneNumber.trim() || null,
        interests: selectedInterests,
        is_private: isPrivateAccount,
      });

      if (res.ok) {
        // If access token returned directly
        if (res.data?.access) {
          await login(res.data.access, res.data.refresh);
          router.push("/");
          return;
        }

        // Fallback token fetch
        const tokenRes = await api.post("/token/", {
          username: username.trim(),
          password,
        });

        if (tokenRes.ok && tokenRes.data?.access) {
          await login(tokenRes.data.access, tokenRes.data.refresh);
          router.push("/");
        } else {
          router.push("/login");
        }
      } else {
        let errorMsg = "Registration failed.";
        if (res.data && typeof res.data === "object") {
          if (res.data.email) {
            errorMsg = Array.isArray(res.data.email) ? res.data.email.join(" ") : String(res.data.email);
            setStep(2); // Jump back to Step 2 so user can easily fix the email
          } else if (res.data.username) {
            errorMsg = Array.isArray(res.data.username) ? res.data.username.join(" ") : String(res.data.username);
            setStep(2);
          } else {
            errorMsg = Object.entries(res.data)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : v}`)
              .join(" | ");
          }
        } else if (res.error) {
          errorMsg = res.error;
        }
        setError(errorMsg);
      }
    } catch {
      setError("Network error. Could not connect to authentication server.");
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (interestName: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interestName) ? prev.filter((i) => i !== interestName) : [...prev, interestName]
    );
  };

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 flex flex-col items-center justify-center select-none">
      {/* Top Brand & Progress Bar */}
      <div className="w-full max-w-lg mb-6 flex flex-col gap-3 animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-[2px] shadow-lg shadow-cyan-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center font-black text-cyan-400 text-sm">
                LX
              </div>
            </div>
            <span className="font-extrabold text-white text-base">LXapp Onboarding</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-cyan-400 font-mono">{progressPercent}%</span>
            <span className="text-xs text-slate-500">Step {step} of {totalSteps}</span>
          </div>
        </div>

        {/* Progress Bar with Glow */}
        <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-white/10 p-[1px]">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 rounded-full transition-all duration-500 ease-out shadow-sm shadow-cyan-500/50"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Flash-Card Container */}
      <div className="w-full max-w-lg glass-panel rounded-3xl border border-white/10 p-6 sm:p-8 shadow-2xl animate-fade-in flex flex-col gap-6 relative overflow-hidden">
        {/* Error Alert Box */}
        {error && (
          <div className="p-3 bg-red-950/50 border border-red-500/30 rounded-2xl text-xs text-red-300 animate-fade-in">
            {error}
          </div>
        )}

        {/* ---------------- STEP 1: BIRTHDAY / AGE (REQUIRED) ---------------- */}
        {step === 1 && (
          <form onSubmit={handleStep1Next} className="flex flex-col gap-6 animate-fade-in">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-bold rounded-full mb-3">
                <span>🎂 Step 1: Age Verification</span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">When&apos;s your birthday?</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Your birthday won&apos;t be shown publicly. This helps us ensure you get age-appropriate experiences.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-400">Date of Birth (Required)</label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  setError("");
                }}
                required
                max={new Date().toISOString().split("T")[0]}
                className="w-full px-4 py-3.5 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-cyan-400 transition"
              />
            </div>

            <button
              type="submit"
              disabled={!dateOfBirth}
              className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-lg shadow-cyan-500/25 transition hover:scale-[1.01]"
            >
              Next Step &rarr;
            </button>
          </form>
        )}

        {/* ---------------- STEP 2: USERNAME, EMAIL & PASSWORD (REQUIRED) ---------------- */}
        {step === 2 && (
          <form onSubmit={handleStep2Next} className="flex flex-col gap-4 animate-fade-in">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-bold rounded-full mb-2">
                <span>🔐 Step 2: Account Credentials</span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">Create your account</h2>
              <p className="text-xs text-slate-400 mt-1">Choose your unique handle and a secure password.</p>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Username (Required)</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                required
                placeholder="e.g. alex_creator"
                className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Email Address (Required)</label>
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
              <label className="text-xs font-semibold text-slate-400 block mb-1">Password (Required)</label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-4 pr-11 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-cyan-400 transition"
                  title={showPassword ? "Hide password" : "Peek password"}
                >
                  {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Confirm Password</label>
              <div className="relative flex items-center">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Repeat your password"
                  className="w-full pl-4 pr-11 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-cyan-400 transition"
                  title={showConfirmPassword ? "Hide password" : "Peek password"}
                >
                  {showConfirmPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
              {passwordMismatch && <p className="text-[11px] text-red-400 mt-1">Passwords do not match.</p>}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-3 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold rounded-xl"
              >
                &larr; Back
              </button>
              <button
                type="submit"
                disabled={!username.trim() || !email.trim() || !password || passwordMismatch}
                className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/20 transition hover:scale-[1.01]"
              >
                Next: Profile Details &rarr;
              </button>
            </div>
          </form>
        )}

        {/* ---------------- STEP 3: GENDER & PHONE NUMBER (SKIPPABLE) ---------------- */}
        {step === 3 && (
          <div className="flex flex-col gap-5 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-bold rounded-full mb-2">
                  <span>📱 Step 3: Profile Details</span>
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight">Tell us about you</h2>
              </div>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="text-xs text-slate-400 hover:text-white font-semibold underline underline-offset-4"
              >
                Skip for now
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-400">Gender (Optional)</label>
              <div className="grid grid-cols-3 gap-2">
                {["Male", "Female", "Other"].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g === gender ? "" : g)}
                    className={`py-2.5 rounded-xl text-xs font-bold transition border ${
                      gender === g
                        ? "bg-purple-500/20 border-purple-500 text-purple-200 shadow-md"
                        : "bg-slate-900 border-white/10 text-slate-300 hover:border-white/20"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-400">Phone Number (Optional)</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1 234 567 8900"
                className="w-full px-4 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-purple-400"
              />
            </div>

            {/* Account Privacy Toggle */}
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-white block">🔒 Private Account</span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Only users you approve as followers can see your posts.
                </span>
              </div>
              <input
                type="checkbox"
                checked={isPrivateAccount}
                onChange={(e) => setIsPrivateAccount(e.target.checked)}
                className="w-5 h-5 accent-purple-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-3 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold rounded-xl"
              >
                &larr; Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex-1 py-3 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-purple-500/20 transition hover:scale-[1.01]"
              >
                Next: Customize Feed &rarr;
              </button>
            </div>
          </div>
        )}

        {/* ---------------- STEP 4: FEED CUSTOMIZATION / INTERESTS (SKIPPABLE) ---------------- */}
        {step === 4 && (
          <div className="flex flex-col gap-5 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-bold rounded-full mb-2">
                  <span>✨ Step 4: Your Feed</span>
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight">What interests you?</h2>
              </div>
              <button
                type="button"
                onClick={handleCompleteRegistration}
                className="text-xs text-slate-400 hover:text-white font-semibold underline underline-offset-4"
              >
                Skip & Finish
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Select topics you love to personalize your feed and discover creators.
            </p>

            {/* Topic Pills Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {AVAILABLE_INTERESTS.map((item) => {
                const isSelected = selectedInterests.includes(item.name);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleInterest(item.name)}
                    className={`p-2.5 rounded-2xl text-xs font-bold transition flex items-center justify-between border ${
                      isSelected
                        ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 border-cyan-400 text-white shadow-md"
                        : "bg-slate-900 border-white/10 text-slate-300 hover:border-white/20"
                    }`}
                  >
                    <span>{item.name}</span>
                    {isSelected && <CheckCircleIcon className="w-4 h-4 text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-3.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold rounded-xl"
              >
                &larr; Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleCompleteRegistration}
                className="flex-1 py-3.5 bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-600 hover:from-cyan-300 hover:to-purple-500 disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-xl shadow-cyan-500/20 transition hover:scale-[1.02] active:scale-100"
              >
                {loading ? "Creating your account..." : "Complete & Enter LXapp 🎉"}
              </button>
            </div>
          </div>
        )}

        {/* Footer Login Link */}
        <div className="pt-4 border-t border-white/5 text-center text-xs text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="text-cyan-400 font-semibold hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
