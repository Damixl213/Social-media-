"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { api, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  SparklesIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  DiamondIcon,
  SendIcon,
  PlusIcon,
  ImageIcon,
  VideoIcon,
  MicIcon,
  XIcon,
  UserIcon,
} from "@/components/icons/Icons";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mediaPreview?: string | null;
  mediaType?: "image" | "video" | "audio" | null;
  mediaName?: string;
  verdict?: string;
  category?: string;
  is_fake?: boolean;
  confidence_score?: number;
  sources?: Array<{ title?: string; url?: string; snippet?: string }>;
  model_used?: string;
  created_at: string;
}

function FactCheckContent() {
  const searchParams = useSearchParams();
  const initialClaim = searchParams.get("claim") || "";
  const initialPostId = searchParams.get("post_id") || "";

  const { user, subscription, refreshUser } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video" | "audio" | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [verificationsHistory, setVerificationsHistory] = useState<any[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Load history from backend
  useEffect(() => {
    api.get<any[]>("/moderation/verifications/").then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setVerificationsHistory(res.data);
      }
    });

    if (initialPostId) {
      sendMessage(initialClaim || "Verify this post content and media", initialPostId);
    } else if (initialClaim) {
      sendMessage(initialClaim);
    }
  }, [initialClaim, initialPostId]);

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

  const startNewChat = () => {
    setMessages([]);
    setInputText("");
    removeMedia();
    setError("");
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const sendMessage = async (textToSend?: string, targetPostId?: string) => {
    const text = (textToSend !== undefined ? textToSend : inputText).trim();

    if (!text && !mediaFile && !targetPostId) return;

    // Create user message
    const userMsgId = `user_${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      content: text || (mediaFile ? `Uploaded ${mediaType} file (${mediaFile.name}) for analysis` : "Verify claim"),
      mediaPreview: mediaPreview,
      mediaType: mediaType,
      mediaName: mediaFile?.name,
      created_at: new Date().toISOString(),
    };

    // Append to local message list immediately
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInputText("");
    setLoading(true);
    setError("");

    // Prepare multi-turn history payload
    const historyPayload = messages.map((m) => ({
      role: m.role === "user" ? "user" : "model",
      content: m.role === "assistant" ? m.verdict || m.content : m.content,
    }));

    try {
      let res;
      if (mediaFile) {
        const formData = new FormData();
        formData.append("claim", text);
        formData.append("media", mediaFile);
        formData.append("history", JSON.stringify(historyPayload));
        if (targetPostId) formData.append("post_id", targetPostId);
        res = await api.postForm<any>("/moderation/verify-claim/", formData);
      } else {
        const payload: any = {
          claim: text,
          history: historyPayload,
        };
        if (targetPostId) payload.post_id = targetPostId;
        res = await api.post<any>("/moderation/verify-claim/", payload);
      }

      setLoading(false);
      removeMedia();

      if (res.ok && res.data) {
        const verdictText = res.data.verdict || res.data.explanation || "Verification analysis complete.";
        const isFake = verdictText.includes("**[FALSE/FAKE]**");
        const isTrue = verdictText.includes("**[TRUE]**");

        const botMsg: ChatMessage = {
          id: `bot_${Date.now()}`,
          role: "assistant",
          content: verdictText,
          verdict: verdictText,
          category: isTrue ? "legitimate" : isFake ? "misinformation" : "unverified",
          is_fake: isFake,
          confidence_score: res.data.confidence_score || 0.94,
          sources: res.data.sources || [],
          model_used: res.data.model_used || "gemini/gemini-3.6-flash",
          created_at: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, botMsg]);
        refreshUser();
      } else {
        if (res.status === 403 && res.data?.status === "UPGRADE_REQUIRED") {
          setError("Your 30-day trial has expired. Please upgrade to continue fact-checking.");
        } else if (res.status === 429 && res.data?.status === "LIMIT_REACHED") {
          setError("Daily query limit reached (8/8). Upgrade for unlimited queries.");
        } else {
          setError(res.error || res.data?.error || "AI assistant encountered an error. Please try again.");
        }
      }
    } catch {
      setLoading(false);
      setError("Network or server connection error.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getVerdictBadge = (verdictText?: string, category?: string) => {
    if (verdictText && verdictText.includes("**[TRUE]**")) {
      return {
        label: "VERIFIED [TRUE]",
        color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm shadow-emerald-500/20",
        icon: ShieldCheckIcon,
      };
    }
    if (verdictText && verdictText.includes("**[FALSE/FAKE]**")) {
      return {
        label: "DEBUNKED [FALSE/FAKE]",
        color: "bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-sm shadow-rose-500/20",
        icon: AlertCircleIcon,
      };
    }
    if (verdictText && verdictText.includes("**[UNVERIFIED]**")) {
      return {
        label: "INCONCLUSIVE [UNVERIFIED]",
        color: "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm shadow-amber-500/20",
        icon: AlertCircleIcon,
      };
    }
    return {
      label: "AI RESEARCH ANSWER",
      color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm shadow-cyan-500/20",
      icon: SparklesIcon,
    };
  };

  const starterPrompts = [
    { label: "Hi Ethen, what can you do?", tag: "Say Hello 👋" },
    { label: "Can humans fly with mechanical wings?", tag: "Science 🔬" },
    { label: "Did NASA find flowing water on Mars?", tag: "Space 🚀" },
    { label: "Do electric cars produce zero lifetime emissions?", tag: "Tech ⚡" },
  ];

  const suggestedFollowUps = [
    "Can you explain that more simply, Ethen?",
    "Why is that the case? Explain the science.",
    "What are other authoritative sources that confirm this?",
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto w-full relative">
      {/* Top Navigation Bar */}
      <header className="px-4 py-3 border-b border-white/10 glass-header flex items-center justify-between z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/25 text-lg">
            🤖
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-sm sm:text-base text-white">Ethen &bull; AI Fact-Checker &amp; Research Companion</h1>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Gemini 3.6 Flash &bull; Real-time Grounding &bull; Vision &amp; Audio</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={startNewChat}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-xs font-semibold text-cyan-300 hover:text-cyan-200 border border-white/10 rounded-xl transition flex items-center gap-1.5"
            title="Start a new fact-check conversation"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>

          {verificationsHistory.length > 0 && (
            <button
              onClick={() => setShowHistoryModal(true)}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 border border-white/10 rounded-xl transition"
            >
              History ({verificationsHistory.length})
            </button>
          )}
        </div>
      </header>

      {/* Chat Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {messages.length === 0 ? (
          /* Empty / Welcome State */
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8 animate-fade-in">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-cyan-500/20 to-indigo-600/20 border border-cyan-500/30 flex items-center justify-center text-3xl mb-4 shadow-xl shadow-cyan-500/10">
              👋
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
              Hi! I&apos;m Ethen.
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mb-6 leading-relaxed">
              I&apos;m your personal AI research and fact-checking companion. Say hello, ask me anything, or upload a <span className="text-cyan-300 font-semibold">video, audio clip, or image</span> to verify facts with live web grounding!
            </p>

            {/* Starter Prompts Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
              {starterPrompts.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(p.label)}
                  className="p-3.5 rounded-2xl glass-panel border border-white/5 hover:border-cyan-500/40 bg-white/[0.02] hover:bg-white/[0.06] transition group flex flex-col gap-1 text-left"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">{p.tag}</span>
                  <span className="text-xs font-medium text-slate-200 group-hover:text-white transition">
                    &ldquo;{p.label}&rdquo;
                  </span>
                </button>
              ))}
            </div>

            {/* Multimodal Upload Callout */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 p-3 rounded-2xl border border-dashed border-white/15 hover:border-cyan-500/40 bg-white/[0.01] hover:bg-white/[0.04] w-full flex items-center justify-center gap-3 cursor-pointer transition"
            >
              <span className="text-base">🎥 🎙️ 🖼️</span>
              <span className="text-xs text-slate-300 font-medium">Click to upload a video or audio clip for acoustic &amp; visual verification</span>
            </div>
          </div>
        ) : (
          /* Message List */
          messages.map((msg) => {
            const isUser = msg.role === "user";

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end gap-3 animate-fade-in">
                  <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%] gap-2">
                    {/* Media Preview inside User Bubble */}
                    {msg.mediaPreview && (
                      <div className="rounded-2xl overflow-hidden border border-cyan-500/30 bg-black/60 p-2 shadow-lg w-full">
                        {msg.mediaType === "video" && (
                          <video src={msg.mediaPreview} controls className="max-h-56 w-full rounded-xl bg-black" />
                        )}
                        {msg.mediaType === "audio" && (
                          <audio src={msg.mediaPreview} controls className="w-full my-1" />
                        )}
                        {msg.mediaType === "image" && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={msg.mediaPreview} alt="User media" className="max-h-56 rounded-xl object-contain mx-auto" />
                        )}
                        {msg.mediaName && (
                          <p className="text-[11px] font-mono text-cyan-300 px-1 mt-1 truncate">
                            📎 {msg.mediaName}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div className="px-4 py-3 bg-gradient-to-r from-cyan-600 to-indigo-600 text-white rounded-3xl rounded-tr-md shadow-lg shadow-cyan-600/20 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                      {msg.content}
                    </div>
                  </div>

                  <div className="w-8 h-8 rounded-full bg-cyan-600/30 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0 text-xs font-bold shadow-md">
                    {user?.username ? user.username.slice(0, 2).toUpperCase() : <UserIcon className="w-4 h-4" />}
                  </div>
                </div>
              );
            }

            // AI Assistant Response Bubble (Ethen)
            const badge = getVerdictBadge(msg.verdict, msg.category);
            const BadgeIcon = badge.icon;

            return (
              <div key={msg.id} className="flex justify-start gap-3 animate-fade-in group">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-cyan-500/25 text-sm">
                  🤖
                </div>

                <div className="flex flex-col gap-3 max-w-[92%] sm:max-w-[85%]">
                  {/* Verdict Badge & Meta Header */}
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-xs font-bold text-cyan-400 flex items-center gap-1">
                      Ethen
                    </span>
                    <span className="text-slate-600">&bull;</span>

                    <div className={`flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[11px] font-black tracking-wider ${badge.color}`}>
                      <BadgeIcon className="w-3 h-3" />
                      <span>{badge.label}</span>
                    </div>

                    {msg.model_used && (
                      <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-lg border border-white/5">
                        {msg.model_used}
                      </span>
                    )}

                    {msg.confidence_score && (
                      <span className="text-[11px] font-mono text-cyan-300 font-bold">
                        {Math.round(msg.confidence_score * 100)}% confidence
                      </span>
                    )}
                  </div>

                  {/* Message Content Box */}
                  <div className="p-4 sm:p-5 rounded-3xl glass-panel border border-white/10 bg-slate-900/90 text-sm text-slate-200 leading-relaxed shadow-xl space-y-3 font-sans">
                    <div className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </div>

                    {/* Grounded Web Sources */}
                    {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                      <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Grounded Citations &amp; Evidence:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.sources.map((s, idx) => (
                            <a
                              key={idx}
                              href={s.url || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 transition flex flex-col text-xs group/link"
                            >
                              <span className="font-bold text-cyan-300 group-hover/link:underline truncate">
                                {s.title || "Reference Source"}
                              </span>
                              {s.snippet && (
                                <span className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                                  {s.snippet}
                                </span>
                              )}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions & Follow-Up Suggestions */}
                  <div className="flex items-center justify-between flex-wrap gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(msg.content, msg.id)}
                        className="text-[11px] text-slate-400 hover:text-cyan-300 transition flex items-center gap-1 font-medium"
                      >
                        <span>{copiedId === msg.id ? "✓ Copied" : "Copy verdict"}</span>
                      </button>
                    </div>

                    {/* Quick follow-up starter chips */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-500 font-semibold">Follow up:</span>
                      {suggestedFollowUps.slice(0, 2).map((followUp, fIdx) => (
                        <button
                          key={fIdx}
                          onClick={() => sendMessage(followUp)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-white/5 hover:bg-white/10 text-cyan-300 hover:text-cyan-200 border border-white/5 rounded-lg transition"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Loading Bubble */}
        {loading && (
          <div className="flex justify-start gap-3 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-cyan-500/25 animate-pulse">
              <SparklesIcon className="w-4 h-4" />
            </div>

            <div className="px-5 py-4 rounded-3xl glass-panel border border-cyan-500/30 bg-slate-900/90 text-sm text-cyan-300 flex items-center gap-3 shadow-xl">
              <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
              <span className="font-medium text-xs">Researching web evidence and analyzing multimodal content...</span>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-red-950/60 border border-red-500/30 rounded-2xl flex items-center justify-between gap-3 text-xs text-red-300 animate-fade-in">
            <div className="flex items-center gap-2">
              <AlertCircleIcon className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError("")}
              className="text-red-400 hover:text-red-200"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Sticky Bottom Message Input Area */}
      <div className="p-3 sm:p-4 border-t border-white/10 glass-panel bg-slate-950/95 backdrop-blur-xl shrink-0 sticky bottom-0 z-30">
        {/* Attached Media Preview Box */}
        {mediaPreview && (
          <div className="mb-2.5 p-2.5 bg-slate-900 border border-cyan-500/40 rounded-2xl flex items-center justify-between gap-3 animate-fade-in shadow-lg">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
                {mediaType === "video" ? <VideoIcon className="w-4 h-4" /> : mediaType === "audio" ? <MicIcon className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{mediaFile?.name}</p>
                <p className="text-[10px] text-cyan-400 uppercase font-semibold">{mediaType} Attached &bull; Vision/Audio Inspection Active</p>
              </div>
            </div>

            <button
              type="button"
              onClick={removeMedia}
              className="p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Input Bar Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          onClick={() => textareaRef.current?.focus()}
          className="flex items-end gap-2 bg-slate-900 border border-white/15 focus-within:border-cyan-400 focus-within:ring-1 focus-within:ring-cyan-400/40 rounded-2xl p-2 transition shadow-xl cursor-text"
        >
          {/* File attachment button */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="video/*,audio/*,image/*"
            className="hidden"
          />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="p-2.5 text-slate-400 hover:text-cyan-300 hover:bg-white/5 rounded-xl transition shrink-0"
            title="Attach Video, Audio, or Image file"
          >
            <PlusIcon className="w-5 h-5" />
          </button>

          {/* Text Area */}
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question, enter a claim, or ask follow-ups (Shift+Enter for newline)..."
            rows={1}
            className="flex-1 min-h-[40px] max-h-32 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none resize-none py-2 px-1 leading-relaxed cursor-text"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={loading || (!inputText.trim() && !mediaFile)}
            onClick={(e) => e.stopPropagation()}
            className="p-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-xl shadow-lg shadow-cyan-500/25 transition shrink-0"
          >
            <SendIcon className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* History Drawer Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg glass-panel rounded-3xl p-6 border border-white/10 shadow-2xl flex flex-col gap-4 max-h-[80vh]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <SparklesIcon className="w-5 h-5 text-cyan-400" />
                <span>Fact-Check Verification History</span>
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex flex-col gap-2.5 flex-1 pr-1">
              {verificationsHistory.map((item, idx) => {
                const badge = getVerdictBadge(item.verdict || item.explanation, item.category);
                return (
                  <div
                    key={item.id || idx}
                    onClick={() => {
                      setShowHistoryModal(false);
                      setMessages([
                        {
                          id: `hist_user_${idx}`,
                          role: "user",
                          content: item.claim,
                          created_at: item.created_at,
                        },
                        {
                          id: `hist_bot_${idx}`,
                          role: "assistant",
                          content: item.verdict || item.explanation,
                          verdict: item.verdict || item.explanation,
                          category: item.category,
                          sources: item.grounded_sources || [],
                          confidence_score: item.confidence_score,
                          model_used: item.model_used,
                          created_at: item.created_at,
                        },
                      ]);
                    }}
                    className="p-3.5 glass-panel rounded-2xl border border-white/5 hover:border-cyan-500/40 cursor-pointer transition flex items-center justify-between gap-3 group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 transition truncate">
                        {item.claim}
                      </p>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {item.verdict || item.explanation}
                      </p>
                    </div>

                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-lg border shrink-0 ${badge.color}`}>
                      {badge.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FactCheckPage() {
  return (
    <AppLayout showRightSidebar={false}>
      <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading conversational fact-checker...</div>}>
        <FactCheckContent />
      </Suspense>
    </AppLayout>
  );
}
