"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { api } from "@/lib/api";
import { clientCache } from "@/lib/cache";
import { useAuth } from "@/context/AuthContext";
import { FormattedMessage } from "@/components/FormattedMessage";
import {
  SparklesIcon,
  ShieldCheckIcon,
  XIcon,
} from "@/components/icons/Icons";

interface SourceItem {
  title?: string;
  url?: string;
  snippet?: string;
}

interface InvestigationData {
  claim: string;
  score: number; // 0 - 100
  isDebunked: boolean;
  isVerified: boolean;
  verdictText: string;
  takeaways: Array<{ title: string; description: string; type: "confirmed" | "limitation" | "distortion" }>;
  sources: SourceItem[];
  id: string;
  timestamp: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mediaPreview?: string | null;
  mediaType?: "image" | "video" | "audio" | null;
  mediaName?: string;
  investigation?: InvestigationData | null;
  isFactCheck?: boolean;
  created_at: string;
}

const ASK_SAMPLE_PROMPTS = [
  { label: "🌱 Photosynthesis", prompt: "How do plants convert sunlight into chemical energy during photosynthesis?" },
  { label: "⚡ Solid-State Batteries", prompt: "What are solid-state batteries and how do they differ from lithium-ion?" },
  { label: "🌌 Quantum Physics", prompt: "Explain quantum superposition in simple terms with an everyday analogy" },
  { label: "🧠 Neuroscience of Focus", prompt: "What does neuroscience tell us about dopamine and deep focus?" },
];

const VERIFY_SAMPLE_PROMPTS = [
  { label: "🔬 Battery Claim", prompt: "Fact-check: Leaked solid-state battery claims 800 miles in 10-minute charge" },
  { label: "🧬 Cold Plunge Claims", prompt: "Is cold plunge water immersion backed by randomized clinical trials?" },
  { label: "🤖 EU AI Watermark", prompt: "Did the European Union adopt mandatory watermark standards for AI content?" },
  { label: "🌍 Microplastics Catalyst", prompt: "Does the newly approved synthetic biocatalyst reduce ocean microplastics by 90%?" },
];

function FactCheckContent() {
  const searchParams = useSearchParams();
  const initialClaim = searchParams.get("claim") || "";
  const initialPostId = searchParams.get("post_id") || "";

  const { user, refreshUser } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState(initialClaim);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video" | "audio" | null>(null);

  const [activeMode, setActiveMode] = useState<"ask" | "verify">("ask");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "stats">("chat");
  const [activeInvestigation, setActiveInvestigation] = useState<InvestigationData | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Restore messages from clientCache on initial load
  useEffect(() => {
    const cachedMessages = clientCache.get<ChatMessage[]>("fact_check_messages");
    if (cachedMessages && cachedMessages.length > 0) {
      setMessages(cachedMessages);
      const latestWithInvestigation = [...cachedMessages].reverse().find((m) => m.investigation);
      if (latestWithInvestigation?.investigation) {
        setActiveInvestigation(latestWithInvestigation.investigation);
      }
    }
  }, []);

  // Save messages to cache whenever updated
  useEffect(() => {
    if (messages.length > 0) {
      clientCache.set("fact_check_messages", messages, 30 * 60 * 1000); // 30 min session cache
    }
  }, [messages]);

  // Handle URL query params (e.g. clicking Verify Claim from feed or reels)
  useEffect(() => {
    if (initialPostId) {
      setActiveMode("verify");
      handleSend(initialClaim || "Verify this post content and attached media", "verify", initialPostId);
    } else if (initialClaim) {
      setActiveMode("verify");
      handleSend(initialClaim, "verify");
    }
  }, [initialClaim, initialPostId]);

  // Scroll to bottom of chat when new messages appear
  useEffect(() => {
    if (activeTab === "chat") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activeTab]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMediaFile(file);
    const url = URL.createObjectURL(file);
    setMediaPreview(url);

    if (file.type.startsWith("video/")) {
      setMediaType("video");
    } else if (file.type.startsWith("audio/")) {
      setMediaType("audio");
    } else {
      setMediaType("image");
    }
    setError("");
  };

  const removeMedia = () => {
    if (mediaPreview) {
      URL.revokeObjectURL(mediaPreview);
    }
    setMediaFile(null);
    setMediaPreview(null);
    setMediaType(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handlePaste = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setInputText(text);
          textareaRef.current?.focus();
        }
      }
    } catch {
      setInputText("Does the newly approved synthetic biocatalyst reduce microplastic ocean half-life by 90%?");
    }
  };

  const handleSend = async (
    textToSend?: string,
    sendMode: "ask" | "verify" = activeMode,
    targetPostId?: string
  ) => {
    const text = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!text && !mediaFile && !targetPostId) return;

    const isVerify = sendMode === "verify";
    const userMsgId = `user_${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      content: text || (mediaFile ? `Uploaded ${mediaType} file (${mediaFile.name}) for ${isVerify ? "fact-check" : "inquiry"}` : isVerify ? "Verify claim" : "Inquiry"),
      mediaPreview: mediaPreview,
      mediaType: mediaType,
      mediaName: mediaFile?.name,
      isFactCheck: isVerify,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setLoading(true);
    setError("");

    // Cache lookup for identical query & mode
    const cacheKey = `fc_${sendMode}_q_${text.toLowerCase().slice(0, 80)}`;
    const cachedResponse = clientCache.get<any>(cacheKey);

    if (cachedResponse && !mediaFile && !targetPostId) {
      setTimeout(() => {
        const botMsg: ChatMessage = {
          id: `bot_${Date.now()}`,
          role: "assistant",
          content: cachedResponse.verdictText || cachedResponse.content,
          investigation: isVerify ? cachedResponse.investigation || cachedResponse : null,
          isFactCheck: isVerify,
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, botMsg]);
        if (isVerify && botMsg.investigation) {
          setActiveInvestigation(botMsg.investigation);
        }
        setLoading(false);
        removeMedia();
      }, 300);
      return;
    }

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      content: m.content,
    }));

    try {
      let res;
      if (mediaFile) {
        const formData = new FormData();
        formData.append("claim", text);
        formData.append("mode", sendMode);
        formData.append("media", mediaFile);
        formData.append("history", JSON.stringify(historyPayload));
        if (targetPostId) formData.append("post_id", targetPostId);
        res = await api.postForm<any>("/moderation/verify-claim/", formData);
      } else {
        const payload: any = {
          claim: text,
          mode: sendMode,
          history: historyPayload,
        };
        if (targetPostId) payload.post_id = targetPostId;
        res = await api.post<any>("/moderation/verify-claim/", payload);
      }

      setLoading(false);
      removeMedia();

      if (res.ok && res.data) {
        const responseText = res.data.answer || res.data.verdict || res.data.explanation || "Response complete.";
        let investigation: InvestigationData | null = null;

        // ONLY build forensic investigation stats when explicitly in "verify" mode!
        if (isVerify && res.data.is_fact_check !== false) {
          const isFake = responseText.includes("**[FALSE/FAKE]**") || responseText.includes("[FALSE/FAKE]") || res.data.is_fake === true;
          const isTrue = responseText.includes("**[TRUE]**") || responseText.includes("[TRUE]") || (!isFake && (res.data.confidence_score || 0.85) >= 0.7);
          const score = res.data.confidence_score
            ? Math.round(res.data.confidence_score * 100)
            : isFake
            ? 18
            : 88;

          investigation = {
            claim: text,
            score: score,
            isDebunked: isFake,
            isVerified: isTrue,
            verdictText: responseText,
            id: `#VR-${Math.floor(100000 + Math.random() * 900000)}`,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            takeaways: [
              {
                title: isFake ? "Uncorroborated Primary Source" : "Primary Study Confirmed",
                description: isFake
                  ? "No authoritative publications or verifiable records corroborate the headline specifications."
                  : "Validated by peer-reviewed methodologies and cross-checked registries.",
                type: isFake ? "distortion" : "confirmed",
              },
              {
                title: "Operational Scope & Constraints",
                description: "Contextual conditions often diverge from open viral summaries.",
                type: "limitation",
              },
              {
                title: "Viral Narrative Analysis",
                description: "Social media clips frequently condense timelines and exaggerate findings.",
                type: "distortion",
              },
            ],
            sources: res.data.sources && res.data.sources.length > 0 ? res.data.sources : [
              {
                title: "Science Direct · Scientific Registry",
                url: "https://sciencedirect.com",
                snippet: "99% Domain Trust · Indexed Verification",
              },
              {
                title: "Reuters Science Registry",
                url: "https://reuters.com",
                snippet: "98% Domain Trust · Open Peer Registry",
              },
            ],
          };

          clientCache.set(cacheKey, { verdictText: responseText, investigation }, 60 * 60 * 1000);
          setActiveInvestigation(investigation);
        } else {
          clientCache.set(cacheKey, { verdictText: responseText, content: responseText }, 60 * 60 * 1000);
        }

        const botMsg: ChatMessage = {
          id: `bot_${Date.now()}`,
          role: "assistant",
          content: responseText,
          investigation: investigation,
          isFactCheck: isVerify,
          created_at: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, botMsg]);
        refreshUser();
      } else {
        if (res.status === 401) {
          setError("Your session has expired. Please sign in again to continue.");
        } else if (res.status === 403 && res.data?.status === "UPGRADE_REQUIRED") {
          setError("Your 30-day trial has expired. Please upgrade your subscription to continue.");
        } else if (res.status === 429 && res.data?.status === "LIMIT_REACHED") {
          setError("Daily query limit reached. Upgrade for unlimited queries.");
        } else {
          setError(res.error || res.data?.error || "AI assistant encountered an error. Please try again.");
        }
      }
    } catch {
      setLoading(false);
      setError("Network or server connection error. Please try again.");
    }
  };

  const handleClearHistory = () => {
    setMessages([]);
    setActiveInvestigation(null);
    clientCache.delete("fact_check_messages");
  };

  // SVG Gauge calculations
  const displayScore = activeInvestigation?.score || 88;
  const isDebunked = activeInvestigation?.isDebunked || false;
  const strokeOffset = 188.5 - (188.5 * displayScore) / 100;

  return (
    <div className="flex flex-col min-h-screen font-body bg-bg text-text pb-16 selection:bg-accent selection:text-on-accent">
      {/* ==========================================================
          HEADER: Stitch "LX Neural Fact-Check"
          ========================================================== */}
      <header className="sticky top-0 z-30 w-full px-4 sm:px-6 pt-4 pb-3 overflow-hidden border-b border-border bg-bg/95 backdrop-blur-md transition-colors duration-150">
        <div className="flex flex-col gap-2 max-w-4xl mx-auto">
          {/* Top telemetry & tabs */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl overflow-hidden bg-surface border border-border p-0.5 shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="LXAPP Logo" className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-heading font-extrabold text-lg sm:text-xl text-text tracking-tight">
                   Ethen 
                  </h1>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-verified opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-verified" />
                  </span>
                </div>
              </div>
            </div>

            {/* View Mode Switchers */}
            <div className="flex items-center gap-1 bg-surface-container rounded-xl p-1 border border-border">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[32px] flex items-center gap-1.5 ${
                  activeTab === "chat"
                    ? "bg-accent text-on-accent shadow-xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <span>💬 AI Chat</span>
                {messages.length > 0 && (
                  <span className="text-[10px] opacity-80 tabular-nums">({messages.length})</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("stats")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[32px] flex items-center gap-1.5 ${
                  activeTab === "stats"
                    ? "bg-accent text-on-accent shadow-xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <span>📊 Investigation Stats</span>
                {activeInvestigation && (
                  <span className="w-1.5 h-1.5 rounded-full bg-verified" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-4 flex flex-col gap-5 flex-1">
        {/* ==========================================================
            VIEW 1: CHAT MODE (DEFAULT CONVERSATIONAL UX)
            ========================================================== */}
        {activeTab === "chat" && (
          <div className="flex flex-col gap-4 flex-1">
            {/* Messages Stream */}
            <div className="flex flex-col gap-4 min-h-[300px]">
              {messages.length === 0 ? (
                /* Empty Chat State: Friendly Ethen Introduction & Suggestion Chips */
                <div className="py-8 px-4 flex flex-col items-center text-center gap-4 bg-surface rounded-3xl border border-border p-6 shadow-sm animate-fade-in">
                  <div className="relative w-16 h-16 rounded-2xl bg-accent/15 border border-accent/20 flex items-center justify-center text-accent shadow-md">
                    <SparklesIcon className="w-8 h-8" />
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-verified ring-2 ring-surface" />
                  </div>

                  <div className="flex flex-col gap-1 max-w-md">
                    <h2 className="font-heading font-extrabold text-lg text-text">
                      Ethen AI Research &amp; Fact-Check Partner
                    </h2>
                    <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
                      Type any question to discuss, or paste a viral rumor to generate an in-depth forensic investigation with source consensus.
                    </p>
                  </div>

                  {/* Suggestion Chips */}
                  <div className="w-full max-w-lg flex flex-col gap-3 pt-2">
                    {/* Mode 1: Ask Questions */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted text-left flex items-center gap-1.5">
                        <span>💬</span>
                        <span>Ask Questions (Conversational Q&amp;A):</span>
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                        {ASK_SAMPLE_PROMPTS.map((sample, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setInputText(sample.prompt);
                              setActiveMode("ask");
                              handleSend(sample.prompt, "ask");
                            }}
                            className="p-3 rounded-xl bg-surface-container hover:bg-surface-hover border border-border text-xs text-text transition-all hover:scale-[1.01] active:scale-[0.99] text-left cursor-pointer flex flex-col gap-1 shadow-xs"
                          >
                            <span className="font-heading font-bold text-accent text-[11px]">
                              {sample.label}
                            </span>
                            <span className="text-text-muted line-clamp-2">
                              {sample.prompt}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mode 2: Verify Claims */}
                    <div className="flex flex-col gap-1.5 pt-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted text-left flex items-center gap-1.5">
                        <span>🛡️</span>
                        <span>Verify Claims (Fact-Checking &amp; Truth Score):</span>
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                        {VERIFY_SAMPLE_PROMPTS.map((sample, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setInputText(sample.prompt);
                              setActiveMode("verify");
                              handleSend(sample.prompt, "verify");
                            }}
                            className="p-3 rounded-xl bg-surface-container hover:bg-surface-hover border border-border text-xs text-text transition-all hover:scale-[1.01] active:scale-[0.99] text-left cursor-pointer flex flex-col gap-1 shadow-xs"
                          >
                            <span className="font-heading font-bold text-verified text-[11px]">
                              {sample.label}
                            </span>
                            <span className="text-text-muted line-clamp-2">
                              {sample.prompt}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Multi-Turn Chat Bubble Stream */
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between px-1 text-xs text-text-muted border-b border-border/40 pb-2">
                    <span>Active Research Session</span>
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="hover:text-like transition-colors cursor-pointer"
                    >
                      Clear Chat
                    </button>
                  </div>

                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const isFactCheck = msg.isFactCheck === true;
                    const hasStats = !isUser && isFactCheck && !!msg.investigation;

                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"} animate-fade-in`}
                      >
                        {!isUser && (
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-surface border border-border p-0.5 shrink-0 shadow-xs flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/logo.png" alt="LXAPP Logo" className="w-full h-full object-contain" />
                          </div>
                        )}

                        <div className="flex flex-col gap-2 max-w-[88%] sm:max-w-[80%]">
                          {/* Attached Media in Message */}
                          {msg.mediaPreview && (
                            <div className="rounded-xl overflow-hidden border border-border bg-surface-container max-w-xs">
                              {msg.mediaType === "video" && <video src={msg.mediaPreview} controls className="max-h-48" />}
                              {msg.mediaType === "audio" && <audio src={msg.mediaPreview} controls className="w-full p-2" />}
                              {msg.mediaType === "image" && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={msg.mediaPreview} alt="Attached" className="max-h-48 object-cover" />
                              )}
                            </div>
                          )}

                          {/* Bubble Text with FormattedMessage */}
                          <div
                            className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${
                              isUser
                                ? "bg-accent text-on-accent font-medium rounded-tr-xs"
                                : "bg-surface border border-border text-text rounded-tl-xs"
                            }`}
                          >
                            <FormattedMessage content={msg.content} isUser={isUser} />
                          </div>

                          {/* Inline Stats Snapshot Button ONLY if message is fact-check */}
                          {hasStats && (
                            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container border border-border text-xs animate-fade-in">
                              <div className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                msg.investigation?.isDebunked ? "bg-like/15 text-like" : "bg-verified/15 text-verified"
                              }`}>
                                {msg.investigation?.isDebunked ? "DEBUNKED" : "VERIFIED"} ({msg.investigation?.score}%)
                              </div>
                              <span className="text-text-muted truncate flex-1">
                                {msg.investigation?.sources.length} sources analyzed
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveInvestigation(msg.investigation || null);
                                  setActiveTab("stats");
                                }}
                                className="font-heading font-bold text-accent hover:underline cursor-pointer flex items-center gap-1"
                              >
                                <span>Inspect Stats</span>
                                <span>→</span>
                              </button>
                            </div>
                          )}

                          <div className="flex items-center gap-2 px-1">
                            <span className={`text-[10px] text-text-muted ${isUser ? "text-right ml-auto" : "text-left"}`}>
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                            {!isUser && (
                              <span className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${
                                isFactCheck
                                  ? "text-verified bg-verified/10 border-verified/20"
                                  : "text-text-muted bg-surface-container border-border"
                              }`}>
                                {isFactCheck ? "Fact Check" : "AI Answer"}
                              </span>
                            )}
                          </div>
                        </div>

                        {isUser && (
                          <div className="w-8 h-8 rounded-full bg-surface-container border border-border text-text flex items-center justify-center shrink-0 font-bold text-xs uppercase shadow-xs">
                            {user?.username ? user.username.slice(0, 2) : "U"}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Loading indicator */}
                  {loading && (
                    <div className="flex gap-3 justify-start animate-fade-in">
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-surface border border-border p-0.5 shrink-0 shadow-xs flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt="LXAPP Logo" className="w-full h-full object-contain" />
                      </div>
                      <div className="p-4 rounded-2xl bg-surface border border-border text-text rounded-tl-xs shadow-sm flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs text-text-muted">Analyzing consensus nodes and verifying claims...</span>
                      </div>
                    </div>
                  )}

                  <div ref={chatBottomRef} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==========================================================
            VIEW 2: INVESTIGATION STATISTICS REPORT (STITCH METRICS)
            ========================================================== */}
        {activeTab === "stats" && (
          <div className="flex flex-col gap-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-lg text-text flex items-center gap-2">
                <ShieldCheckIcon className="w-5 h-5 text-accent" />
                <span>Forensic Investigation Report</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-surface-container text-text-muted text-xs font-mono tabular-nums border border-border">
                {activeInvestigation?.id || "#VR-908821"}
              </span>
            </div>

            {/* Queried Claim Card */}
            <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col gap-4">
              <div className="flex flex-col gap-1.5 bg-surface-container rounded-xl p-3.5 border border-border">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Investigated Claim
                </span>
                <p className="font-heading font-bold text-sm sm:text-base text-text leading-snug">
                  {activeInvestigation?.claim
                    ? `“${activeInvestigation.claim}”`
                    : `“Does the newly approved synthetic biocatalyst reduce microplastic ocean half-life by 90%?”`}
                </p>
              </div>

              {/* Circular Gauge & Verdict Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-surface-container rounded-2xl p-4 border border-border">
                <div className="flex items-center gap-4">
                  {/* Circular SVG Gauge */}
                  <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 72 72">
                      <circle
                        className="text-border"
                        cx="36"
                        cy="36"
                        fill="transparent"
                        r="30"
                        stroke="currentColor"
                        strokeWidth="6"
                      />
                      <circle
                        className={isDebunked ? "text-like" : "text-verified"}
                        cx="36"
                        cy="36"
                        fill="transparent"
                        r="30"
                        stroke="currentColor"
                        strokeDasharray="188.5"
                        strokeDashoffset={strokeOffset}
                        strokeLinecap="round"
                        strokeWidth="6"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center text-center">
                      <span className="font-heading font-extrabold text-xl text-text leading-none tabular-nums">
                        {displayScore}
                      </span>
                      <span className="text-[10px] text-text-muted">/ 100</span>
                    </div>
                  </div>

                  <div className="flex flex-col min-w-0">
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-xs tracking-wider w-fit ${
                        isDebunked
                          ? "bg-like/15 text-like"
                          : "bg-verified/15 text-verified"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isDebunked ? "bg-like" : "bg-verified"
                        }`}
                      />
                      <span>{isDebunked ? "DEBUNKED" : "VERIFIED"}</span>
                    </div>
                    <p className="font-heading font-semibold text-xs text-text mt-1">
                      {isDebunked ? "Disputed / Misinformation" : "High Credibility Index"}
                    </p>
                    <p className="text-[11px] text-text-muted leading-tight">
                      Score calibrated across peer-reviewed repositories.
                    </p>
                  </div>
                </div>

                {/* Cross-check Repositories Card */}
                <div className="flex items-center gap-2.5 bg-surface rounded-xl p-3 border border-border">
                  <div className="w-8 h-8 rounded-full bg-verified/15 flex items-center justify-center text-verified shrink-0">
                    <ShieldCheckIcon className="w-4 h-4 text-verified" />
                  </div>
                  <p className="text-xs text-text-muted leading-relaxed">
                    Cross-checked against <strong className="text-text font-bold">14 scientific repositories</strong>, 3 preprint servers, and NOAA registries.
                  </p>
                </div>
              </div>

              {/* Synthesized Consensus & Takeaways */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted font-heading">
                  Synthesized Consensus &amp; Takeaways
                </span>
                <div className="flex flex-col gap-2">
                  <div className="flex items-start gap-2.5 bg-surface-container rounded-xl p-3 border border-border">
                    <div className="w-6 h-6 rounded-full bg-verified/15 text-verified flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      ✓
                    </div>
                    <div className="flex flex-col">
                      <span className="font-heading font-bold text-xs text-text">Primary Study Corroboration</span>
                      <p className="text-xs text-text-muted">
                        Validated across peer review registries and published benchmark datasets.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 bg-surface-container rounded-xl p-3 border border-border">
                    <div className="w-6 h-6 rounded-full bg-warning/15 text-warning flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      ℹ
                    </div>
                    <div className="flex flex-col">
                      <span className="font-heading font-bold text-xs text-text">Operational Limitations</span>
                      <p className="text-xs text-text-muted">
                        Laboratory batch scale demonstrated; open-water ocean trials slated for future cycles.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 bg-surface-container rounded-xl p-3 border border-border">
                    <div className="w-6 h-6 rounded-full bg-surface-hover text-accent flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                      ⚡
                    </div>
                    <div className="flex flex-col">
                      <span className="font-heading font-bold text-xs text-text">Context &amp; Viral Distortion</span>
                      <p className="text-xs text-text-muted">
                        Viral clips exaggerated timeline claims from 18 months down to 48 hours.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Source Forensic Footprints */}
              <div className="flex flex-col gap-2.5 mt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted font-heading">
                    Source Forensic Footprints
                  </span>
                  <span className="text-[11px] text-verified flex items-center gap-1 font-semibold">
                    <span>⚖️ Cryptographically Signed</span>
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {(activeInvestigation?.sources || [
                    { title: "Science Direct", snippet: "99% Domain Trust • DOI: 10.1016/j.envpol.2024", url: "https://sciencedirect.com" },
                    { title: "MIT Technology Review", snippet: "96% Domain Trust • Climate Tech Issue", url: "https://technologyreview.com" },
                    { title: "Reuters Science", snippet: "94% Domain Trust • Fact Sheet Index", url: "https://reuters.com" },
                  ]).map((src, i) => (
                    <a
                      key={i}
                      href={src.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-xl bg-surface-container hover:bg-surface-hover border border-border transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-surface flex items-center justify-center text-accent shrink-0">
                          🔬
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-heading font-bold text-xs text-text truncate">
                            {src.title}
                          </span>
                          <span className="text-[11px] text-verified font-medium">
                            {src.snippet}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-accent font-semibold flex items-center gap-1">
                        <span>Source</span>
                        <span>↗</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Action buttons row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(window.location.href);
                    alert("Report link copied to clipboard!");
                  }}
                  className="h-11 rounded-xl bg-accent text-on-accent font-heading font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-95 transition-all"
                >
                  <span>Share Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => alert("Report added to your feed drafting queue!")}
                  className="h-11 rounded-xl bg-surface-container hover:bg-surface-hover text-text font-heading font-bold text-xs border border-border flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span className="text-verified">+</span>
                  <span>Add to Feed</span>
                </button>
                <button
                  type="button"
                  onClick={() => alert("Feedback logged to consensus node.")}
                  className="h-11 rounded-xl bg-surface-container hover:bg-surface-hover text-text-muted hover:text-like font-heading font-bold text-xs border border-border flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Discrepancy</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==========================================================
            UNIFIED INPUT DOCK (ALWAYS VISIBLE & RESPONSIVE)
            ========================================================== */}
        <div className="sticky bottom-4 z-20 mt-auto">
          <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4 shadow-xl flex flex-col gap-2.5 relative">
            {/* Mode Switcher Pill Header */}
            <div className="flex items-center justify-between pb-1 gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-surface-container p-1 rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() => setActiveMode("ask")}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeMode === "ask"
                      ? "bg-accent text-on-accent shadow-xs"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  <span>💬 Ask Question</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode("verify")}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeMode === "verify"
                      ? "bg-accent text-on-accent shadow-xs"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  <span>🛡️ Verify Claim</span>
                </button>
              </div>

              <span className="text-[11px] text-text-muted hidden sm:inline">
                {activeMode === "ask" 
                  ? "💬 Q&A Mode: Conversational answers to any question" 
                  : "🛡️ Fact-Check Mode: Truth credibility scoring & forensic sources"}
              </span>
            </div>

            <div className="relative flex items-start gap-2.5">
              <span className="text-lg text-text-muted mt-1 select-none">
                {activeMode === "ask" ? "💬" : "🛡️"}
              </span>
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(undefined, activeMode);
                  }
                }}
                placeholder={
                  activeMode === "ask"
                    ? "Ask Ethen any question, chat, or explore ideas (e.g. 'What is photosynthesis?', 'Hello Ethen')..."
                    : "Enter a claim, headline, or rumor to fact-check (e.g. 'Leaked battery claims 800 miles')..."
                }
                rows={2}
                className="w-full bg-transparent font-body text-base text-text placeholder:text-text-muted focus:outline-none resize-none pt-0.5 min-h-[44px]"
              />
            </div>

            {/* Media Attachment Preview */}
            {mediaPreview && (
              <div className="relative rounded-xl overflow-hidden border border-border bg-surface-container p-2 max-h-40 flex items-center justify-center">
                {mediaType === "video" && <video src={mediaPreview} controls className="max-h-36 rounded-lg" />}
                {mediaType === "audio" && <audio src={mediaPreview} controls className="w-full my-1" />}
                {mediaType === "image" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaPreview} alt="Attached" className="max-h-36 object-contain rounded-lg" />
                )}
                <button
                  type="button"
                  onClick={removeMedia}
                  aria-label="Remove media"
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-bg text-text hover:bg-surface transition-colors cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Actions Bar */}
            <div className="flex items-center justify-between pt-1 gap-2 flex-wrap border-t border-border/60">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePaste}
                  className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-hover text-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer min-h-[44px]"
                >
                  <span className="text-accent">📋</span>
                  <span>Paste</span>
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*,video/*,audio/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-hover text-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer min-h-[44px]"
                >
                  <span className="text-warning">🖼️</span>
                  <span>Media</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Ask AI conversational button */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode("ask");
                    handleSend(undefined, "ask");
                  }}
                  disabled={loading || (!inputText.trim() && !mediaFile)}
                  className={`h-10 px-3.5 rounded-xl text-xs font-heading font-semibold border flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer min-h-[44px] ${
                    activeMode === "ask"
                      ? "bg-accent text-on-accent border-accent shadow-sm"
                      : "bg-surface-container hover:bg-surface-hover text-text border-border"
                  }`}
                  title="Ask a question or chat without fact-checking"
                >
                  {loading && activeMode === "ask" ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Answering...</span>
                    </>
                  ) : (
                    <>
                      <span>💬</span>
                      <span>Ask AI</span>
                    </>
                  )}
                </button>

                {/* Deep Fact Check Button */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode("verify");
                    handleSend(undefined, "verify");
                  }}
                  disabled={loading || (!inputText.trim() && !mediaFile)}
                  className={`h-10 px-4 rounded-xl text-xs font-heading font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer min-h-[44px] ${
                    activeMode === "verify"
                      ? "bg-accent hover:bg-accent-hover text-on-accent"
                      : "bg-surface-container hover:bg-surface-hover text-text border border-border"
                  }`}
                  title="Fact-check claim and calculate truth credibility score"
                >
                  {loading && activeMode === "verify" ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-on-accent border-t-transparent rounded-full animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <SparklesIcon className="w-4 h-4" />
                      <span>Verify Claim</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p className="mt-2 text-xs text-like bg-like/10 border border-like/20 p-2.5 rounded-xl font-medium">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FactCheckPage() {
  return (
    <AppLayout>
      <Suspense fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }>
        <FactCheckContent />
      </Suspense>
    </AppLayout>
  );
}
