"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { api, postForm, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  MessageIcon,
  SendIcon,
  PlusIcon,
  UserIcon,
  MicIcon,
  PlayIcon,
  PauseIcon,
  UsersGroupIcon,
  XIcon,
  SearchIcon,
  CheckCircleIcon,
  TrashIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/icons/Icons";

interface ChatUser {
  id: number;
  username: string;
  first_name?: string;
  last_name?: string;
  profile_picture?: string | null;
  is_following_creator?: boolean;
}

interface DirectChat {
  id: number;
  user1: ChatUser;
  user2: ChatUser;
  user1_username: string;
  user2_username: string;
  last_message?: {
    id: number;
    content: string;
    has_voice_note?: boolean;
    sender_id: number;
    sender_username: string;
    created_at: string;
  };
  created_at: string;
  updated_at: string;
}

interface GroupChat {
  id: number;
  name: string;
  description?: string;
  group_icon?: string | null;
  creator: ChatUser;
  creator_username: string;
  members: ChatUser[];
  admins?: ChatUser[];
  members_count: number;
  is_public: boolean;
  is_admin: boolean;
  is_creator: boolean;
  is_member: boolean;
  last_message?: {
    id: number;
    content: string;
    has_voice_note?: boolean;
    is_announcement?: boolean;
    sender_id: number;
    sender_username: string;
    created_at: string;
  };
  created_at: string;
  updated_at: string;
}

interface MessageItem {
  id: number;
  sender: ChatUser | number;
  sender_username: string;
  sender_profile_picture?: string | null;
  content: string;
  voice_note?: string | null;
  is_announcement?: boolean;
  is_read?: boolean;
  created_at: string;
}

export default function MessagesPage() {
  const { user, isLoggedIn } = useAuth();
  const [chatType, setChatType] = useState<"direct" | "group" | "discover">("direct");

  // Direct chat state
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [selectedDirectChat, setSelectedDirectChat] = useState<DirectChat | null>(null);

  // Group chat state
  const [groupChats, setGroupChats] = useState<GroupChat[]>([]);
  const [selectedGroupChat, setSelectedGroupChat] = useState<GroupChat | null>(null);

  // Public Discoverable Groups
  const [discoverGroups, setDiscoverGroups] = useState<GroupChat[]>([]);
  const [searchGroupQuery, setSearchGroupQuery] = useState("");
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [joinGroupTarget, setJoinGroupTarget] = useState<GroupChat | null>(null);

  // Message stream
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Audio Recording (Voice Notes)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Audio Playback
  const [playingAudioId, setPlayingAudioId] = useState<number | string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Modals
  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showGroupInfoModal, setShowGroupInfoModal] = useState(false);

  // User search / Followers for invite
  const [searchUserQuery, setSearchUserQuery] = useState("");
  const [foundUsers, setFoundUsers] = useState<any[]>([]);
  const [myFollowers, setMyFollowers] = useState<any[]>([]);

  // Create Group form
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [isPublicGroup, setIsPublicGroup] = useState(true);
  const [selectedMemberIds, setSelectedMemberIds] = useState<number[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load Chats & Followers
  useEffect(() => {
    if (!isLoggedIn) return;

    setLoadingChats(true);
    Promise.all([
      api.get<DirectChat[]>("/messages/direct-chats/"),
      api.get<GroupChat[]>("/messages/group-chats/"),
      api.get<any[]>(`/posts/search/users/?q=`),
    ]).then(([directRes, groupRes, followersRes]) => {
      setLoadingChats(false);
      if (directRes.ok && Array.isArray(directRes.data)) {
        setDirectChats(directRes.data);
        if (directRes.data.length > 0 && !selectedDirectChat && !selectedGroupChat) {
          setSelectedDirectChat(directRes.data[0]);
        }
      }
      if (groupRes.ok && Array.isArray(groupRes.data)) {
        setGroupChats(groupRes.data);
      }
      if (followersRes.ok && Array.isArray(followersRes.data)) {
        setMyFollowers(followersRes.data.filter((u: any) => u.id !== user?.id));
      }
    });
  }, [isLoggedIn]);

  // Load Public Discover Groups
  const loadDiscoverGroups = async (query = "") => {
    setLoadingDiscover(true);
    const res = await api.get<GroupChat[]>(`/messages/group-chats/?discover=true&search=${encodeURIComponent(query)}`);
    setLoadingDiscover(false);
    if (res.ok && Array.isArray(res.data)) {
      setDiscoverGroups(res.data);
    }
  };

  useEffect(() => {
    if (chatType === "discover") {
      loadDiscoverGroups(searchGroupQuery);
    }
  }, [chatType]);

  // Load Direct Messages
  useEffect(() => {
    if (!selectedDirectChat) return;

    setLoadingMessages(true);
    api.get<MessageItem[]>(`/messages/direct-chats/${selectedDirectChat.id}/`).then((res) => {
      setLoadingMessages(false);
      if (res.ok && Array.isArray(res.data)) {
        setMessages(res.data);
      }
    });
  }, [selectedDirectChat]);

  // Load Group Messages
  useEffect(() => {
    if (!selectedGroupChat) return;

    setLoadingMessages(true);
    api.get<MessageItem[]>(`/messages/group-chats/${selectedGroupChat.id}/messages/`).then((res) => {
      setLoadingMessages(false);
      if (res.ok && Array.isArray(res.data)) {
        setMessages(res.data);
      }
    });
  }, [selectedGroupChat]);

  const getOtherUser = (chat: DirectChat): ChatUser => {
    if (!user) return chat.user2;
    const u1Id = typeof chat.user1 === "object" ? chat.user1.id : (chat.user1 as any);
    const u1Obj = typeof chat.user1 === "object" ? chat.user1 : { id: chat.user1, username: chat.user1_username };
    const u2Obj = typeof chat.user2 === "object" ? chat.user2 : { id: chat.user2, username: chat.user2_username };
    return u1Id === user.id ? u2Obj : u1Obj;
  };

  // Voice Note Recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setRecordedAudioBlob(audioBlob);
        setRecordedAudioUrl(URL.createObjectURL(audioBlob));
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      alert("Microphone access denied or unavailable.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    }
  };

  const cancelRecording = () => {
    if (isRecording) stopRecording();
    setRecordedAudioBlob(null);
    if (recordedAudioUrl) {
      URL.revokeObjectURL(recordedAudioUrl);
      setRecordedAudioUrl(null);
    }
    setRecordingDuration(0);
  };

  // Audio Playback
  const togglePlayAudio = (id: number | string, audioSrc: string) => {
    if (playingAudioId === id) {
      activeAudioRef.current?.pause();
      setPlayingAudioId(null);
      return;
    }

    if (activeAudioRef.current) activeAudioRef.current.pause();

    const audio = new Audio(resolveMediaUrl(audioSrc));
    activeAudioRef.current = audio;
    setPlayingAudioId(id);

    audio.play().catch(() => setPlayingAudioId(null));
    audio.onended = () => setPlayingAudioId(null);
    audio.onerror = () => setPlayingAudioId(null);
  };

  // Send Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() && !recordedAudioBlob) return;
    if (!selectedDirectChat && !selectedGroupChat) return;

    setSubmitting(true);
    const formData = new FormData();
    if (newMessage.trim()) formData.append("content", newMessage.trim());
    if (recordedAudioBlob) {
      formData.append("voice_note", recordedAudioBlob, "voice_note.webm");
    }

    let endpoint = "";
    if (chatType === "direct" && selectedDirectChat) {
      endpoint = `/messages/direct-chats/${selectedDirectChat.id}/`;
    } else if ((chatType === "group" || chatType === "discover") && selectedGroupChat) {
      endpoint = `/messages/group-chats/${selectedGroupChat.id}/messages/`;
    }

    const res = await postForm<MessageItem>(endpoint, formData, true);
    setSubmitting(false);

    if (res.ok && res.data) {
      setMessages((prev) => [...prev, res.data]);
      setNewMessage("");
      cancelRecording();
    } else {
      alert(res.error || "Failed to send message.");
    }
  };

  // User search
  const handleUserSearch = async (val: string) => {
    setSearchUserQuery(val);
    if (val.trim().length < 2) {
      setFoundUsers(myFollowers);
      return;
    }
    const res = await api.get<any[]>(`/posts/search/users/?q=${encodeURIComponent(val)}`);
    if (res.ok && Array.isArray(res.data)) {
      setFoundUsers(res.data.filter((u: any) => u.id !== user?.id));
    }
  };

  // Start Direct Chat
  const handleStartDirectChat = async (targetUserId: number) => {
    setShowNewDirectModal(false);
    const res = await api.post<DirectChat>("/messages/direct-chats/", { user_id: targetUserId });
    if (res.ok && res.data) {
      setDirectChats((prev) => {
        const exists = prev.find((c) => c.id === res.data.id);
        return exists ? prev : [res.data, ...prev];
      });
      setSelectedDirectChat(res.data);
      setSelectedGroupChat(null);
      setChatType("direct");
    }
  };

  // Create Group Chat
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;

    const res = await api.post<GroupChat>("/messages/group-chats/", {
      name: groupName.trim(),
      description: groupDesc.trim(),
      is_public: isPublicGroup,
      member_ids: selectedMemberIds,
    });

    if (res.ok && res.data) {
      setGroupChats((prev) => [res.data, ...prev]);
      setSelectedGroupChat(res.data);
      setSelectedDirectChat(null);
      setChatType("group");
      setShowCreateGroupModal(false);
      setGroupName("");
      setGroupDesc("");
      setSelectedMemberIds([]);
      alert(`Group '${res.data.name}' Created successfully! Invitations sent to ${selectedMemberIds.length} user(s).`);
    } else {
      alert(res.error || "Failed to create group.");
    }
  };

  // Join Public Group
  const handleConfirmJoinGroup = async () => {
    if (!joinGroupTarget) return;
    const grp = joinGroupTarget;
    setJoinGroupTarget(null);

    const res = await api.post<{ message: string; group: GroupChat }>(`/messages/group-chats/${grp.id}/join/`);
    if (res.ok && res.data?.group) {
      const updated = res.data.group;
      setGroupChats((prev) => {
        const exists = prev.find((g) => g.id === grp.id);
        return exists ? prev.map((g) => (g.id === grp.id ? updated : g)) : [updated, ...prev];
      });
      setSelectedGroupChat(updated);
      setSelectedDirectChat(null);
      setChatType("group");
      alert(res.data.message || `Joined '${grp.name}' successfully!`);
    } else {
      alert(res.error || "Could not join group.");
    }
  };

  // Invite member to group
  const handleInviteMemberToGroup = async (userId: number) => {
    if (!selectedGroupChat) return;

    const res = await api.post(`/messages/group-chats/${selectedGroupChat.id}/add-member/`, {
      user_id: userId,
    });

    if (res.ok) {
      alert(res.data?.message || "Invitation notification sent to user!");
    } else {
      alert(res.error || "Could not send invitation.");
    }
  };

  // Promote / Demote Admin
  const handleToggleAdmin = async (memberId: number, currentIsAdmin: boolean) => {
    if (!selectedGroupChat) return;
    const action = currentIsAdmin ? "demote" : "promote";

    const res = await api.post(`/messages/group-chats/${selectedGroupChat.id}/promote-admin/`, {
      user_id: memberId,
      action,
    });

    if (res.ok && res.data?.group) {
      setSelectedGroupChat(res.data.group);
      setGroupChats((prev) => prev.map((g) => (g.id === selectedGroupChat.id ? res.data.group : g)));
      alert(res.data.message);
    } else {
      alert(res.error || "Failed to update admin role.");
    }
  };

  // Kick / Remove Member
  const handleKickMember = async (memberId: number, memberUsername: string) => {
    if (!selectedGroupChat) return;
    if (!confirm(`Are you sure you want to kick @${memberUsername} from this group?`)) return;

    const res = await api.post(`/messages/group-chats/${selectedGroupChat.id}/remove-member/`, {
      user_id: memberId,
    });

    if (res.ok && res.data?.group) {
      setSelectedGroupChat(res.data.group);
      setGroupChats((prev) => prev.map((g) => (g.id === selectedGroupChat.id ? res.data.group : g)));
      alert(res.data.message || "Member removed.");
    } else {
      alert(res.error || "Could not remove member.");
    }
  };

  // Leave Group
  const handleLeaveGroup = async () => {
    if (!selectedGroupChat) return;
    if (!confirm("Are you sure you want to leave this group?")) return;

    const res = await api.post(`/messages/group-chats/${selectedGroupChat.id}/leave/`);
    if (res.ok) {
      setGroupChats((prev) => prev.filter((g) => g.id !== selectedGroupChat.id));
      setSelectedGroupChat(null);
      setShowGroupInfoModal(false);
    }
  };

  const isCurrentAdmin = selectedGroupChat ? selectedGroupChat.is_admin || selectedGroupChat.is_creator : false;
  const activeChatSelected = chatType === "direct" ? !!selectedDirectChat : !!selectedGroupChat;

  return (
    <AppLayout showRightSidebar={false}>
      <div className="flex h-screen border-r border-white/10 select-none">
        {/* Left Sidebar */}
        <div
          className={`w-full md:w-80 lg:w-96 flex flex-col border-r border-white/10 ${
            activeChatSelected ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Top Header */}
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageIcon className="w-5 h-5 text-cyan-400" />
              <h1 className="font-bold text-lg text-white">Messages</h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setFoundUsers(myFollowers);
                  setShowNewDirectModal(true);
                }}
                className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition"
                title="New Direct Message"
              >
                <PlusIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setFoundUsers(myFollowers);
                  setShowCreateGroupModal(true);
                }}
                className="p-2 rounded-xl bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 transition"
                title="Create New Group"
              >
                <UsersGroupIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Type Tabs */}
          <div className="flex items-center border-b border-white/10 bg-slate-950/60 p-1">
            <button
              onClick={() => {
                setChatType("direct");
                if (directChats.length > 0 && !selectedDirectChat) setSelectedDirectChat(directChats[0]);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                chatType === "direct" ? "bg-cyan-500 text-slate-950 shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Direct ({directChats.length})</span>
            </button>

            <button
              onClick={() => {
                setChatType("group");
                if (groupChats.length > 0 && !selectedGroupChat) setSelectedGroupChat(groupChats[0]);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                chatType === "group" ? "bg-purple-500 text-white shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              <UsersGroupIcon className="w-3.5 h-3.5" />
              <span>Joined ({groupChats.length})</span>
            </button>

            <button
              onClick={() => {
                setChatType("discover");
                loadDiscoverGroups();
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                chatType === "discover" ? "bg-indigo-500 text-white shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              <SearchIcon className="w-3.5 h-3.5" />
              <span>Discover</span>
            </button>
          </div>

          {/* List Area */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/5">
            {loadingChats ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading conversations...</div>
            ) : chatType === "direct" ? (
              directChats.length > 0 ? (
                directChats.map((chat) => {
                  const other = getOtherUser(chat);
                  const isSelected = selectedDirectChat?.id === chat.id;

                  return (
                    <button
                      key={chat.id}
                      onClick={() => {
                        setSelectedDirectChat(chat);
                        setSelectedGroupChat(null);
                      }}
                      className={`w-full p-4 flex items-center gap-3 text-left transition ${
                        isSelected ? "bg-white/10" : "hover:bg-white/5"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-full bg-slate-800 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm ring-2 ring-cyan-500/30">
                        {other.profile_picture ? (
                          <img src={other.profile_picture} alt={other.username} className="w-full h-full object-cover" />
                        ) : (
                          other.username.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-sm text-white truncate">
                            {other.first_name ? `${other.first_name} ${other.last_name || ""}`.trim() : `@${other.username}`}
                          </p>
                          <span className="text-[10px] text-slate-500">
                            {chat.last_message ? new Date(chat.last_message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-mono">@{other.username}</p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {chat.last_message?.has_voice_note
                            ? "🎙️ Voice Note"
                            : chat.last_message?.content || "Click to open conversation"}
                        </p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-8 text-center flex flex-col items-center justify-center gap-3 text-slate-400">
                  <MessageIcon className="w-8 h-8 text-slate-600" />
                  <p className="text-xs">No direct chats yet</p>
                  <button
                    onClick={() => setShowNewDirectModal(true)}
                    className="px-4 py-2 bg-cyan-500 text-slate-950 font-bold text-xs rounded-xl"
                  >
                    Start a Chat
                  </button>
                </div>
              )
            ) : chatType === "group" ? (
              groupChats.length > 0 ? (
                groupChats.map((group) => {
                  const isSelected = selectedGroupChat?.id === group.id;

                  return (
                    <button
                      key={group.id}
                      onClick={() => {
                        setSelectedGroupChat(group);
                        setSelectedDirectChat(null);
                      }}
                      className={`w-full p-4 flex items-center gap-3 text-left transition ${
                        isSelected ? "bg-white/10" : "hover:bg-white/5"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 shrink-0 overflow-hidden flex items-center justify-center font-bold text-white text-sm shadow-md">
                        {group.group_icon ? (
                          <img src={group.group_icon} alt={group.name} className="w-full h-full object-cover" />
                        ) : (
                          <UsersGroupIcon className="w-6 h-6" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-sm text-white truncate">{group.name}</p>
                          <span className="text-[10px] text-purple-300 font-semibold bg-purple-500/20 px-2 py-0.5 rounded-full">
                            {group.members_count || group.members?.length || 1} members
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {group.last_message?.is_announcement
                            ? `📢 ${group.last_message.sender_username}: Announcement`
                            : group.last_message?.has_voice_note
                            ? `🎙️ ${group.last_message.sender_username}: Voice Note`
                            : group.last_message
                            ? `${group.last_message.sender_username}: ${group.last_message.content}`
                            : group.description || "Group chat created"}
                        </p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-8 text-center flex flex-col items-center justify-center gap-3 text-slate-400">
                  <UsersGroupIcon className="w-8 h-8 text-purple-500" />
                  <p className="text-xs">No joined groups yet</p>
                  <button
                    onClick={() => setShowCreateGroupModal(true)}
                    className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-bold text-xs rounded-xl"
                  >
                    Create First Group
                  </button>
                </div>
              )
            ) : (
              // Discover Public Groups
              <div className="p-3 flex flex-col gap-3">
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-900 border border-white/10 rounded-xl">
                  <SearchIcon className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchGroupQuery}
                    onChange={(e) => {
                      setSearchGroupQuery(e.target.value);
                      loadDiscoverGroups(e.target.value);
                    }}
                    placeholder="Search public groups..."
                    className="w-full bg-transparent text-xs text-white outline-none"
                  />
                </div>

                {loadingDiscover ? (
                  <p className="text-xs text-slate-400 p-4 text-center">Searching public groups...</p>
                ) : discoverGroups.length > 0 ? (
                  discoverGroups.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs">
                          {g.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-bold text-sm text-white truncate">{g.name}</h4>
                            {g.creator?.id === user?.id || g.is_creator ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                                Created
                              </span>
                            ) : g.is_member || groupChats.some((jc) => jc.id === g.id) ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                                Joined
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            By @{g.creator_username || g.creator?.username} &middot; {g.members_count || 1} members
                          </p>
                        </div>
                      </div>

                      {g.description && <p className="text-xs text-slate-300 line-clamp-2">{g.description}</p>}

                      {g.creator?.id === user?.id || g.is_creator ? (
                        <button
                          disabled
                          className="w-full py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-bold text-xs rounded-xl cursor-default"
                        >
                          Created (Your Group)
                        </button>
                      ) : g.is_member || groupChats.some((jc) => jc.id === g.id) ? (
                        <button
                          onClick={() => {
                            const target = groupChats.find((jc) => jc.id === g.id) || g;
                            setSelectedGroupChat(target);
                            setSelectedDirectChat(null);
                            setChatType("group");
                          }}
                          className="w-full py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-300 font-bold text-xs rounded-xl transition"
                        >
                          Joined (Open Chat)
                        </button>
                      ) : (
                        <button
                          onClick={() => setJoinGroupTarget(g)}
                          className="w-full py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                        >
                          Join Group & Follow Creator
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 p-4 text-center">No public groups found.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Active Conversation Pane */}
        <div
          className={`flex-1 flex flex-col ${
            !activeChatSelected ? "hidden md:flex" : "flex"
          }`}
        >
          {selectedDirectChat || selectedGroupChat ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-white/10 flex items-center justify-between glass-header">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => {
                      setSelectedDirectChat(null);
                      setSelectedGroupChat(null);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-white md:hidden"
                  >
                    &larr; Back
                  </button>

                  {chatType === "direct" && selectedDirectChat ? (
                    (() => {
                      const other = getOtherUser(selectedDirectChat);
                      return (
                        <div className="flex items-center gap-3">
                          <Link href={`/profile/${other.username}`} className="w-10 h-10 rounded-full bg-slate-800 overflow-hidden flex items-center justify-center font-bold text-white text-sm shrink-0 ring-2 ring-cyan-500/30">
                            {other.profile_picture ? (
                              <img src={other.profile_picture} alt={other.username} className="w-full h-full object-cover" />
                            ) : (
                              other.username.slice(0, 2).toUpperCase()
                            )}
                          </Link>
                          <div className="min-w-0">
                            <Link href={`/profile/${other.username}`} className="font-bold text-sm text-white hover:text-cyan-400 transition truncate block">
                              {other.first_name ? `${other.first_name} ${other.last_name || ""}`.trim() : `@${other.username}`}
                            </Link>
                            <p className="text-xs text-cyan-400 font-mono">@{other.username}</p>
                          </div>
                        </div>
                      );
                    })()
                  ) : selectedGroupChat ? (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-white text-sm shrink-0">
                        {selectedGroupChat.group_icon ? (
                          <img src={selectedGroupChat.group_icon} alt={selectedGroupChat.name} className="w-full h-full object-cover rounded-2xl" />
                        ) : (
                          <UsersGroupIcon className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-bold text-sm text-white truncate">{selectedGroupChat.name}</h2>
                        <p className="text-xs text-purple-300">
                          {selectedGroupChat.members_count || selectedGroupChat.members?.length || 1} members &middot; Created by @{selectedGroupChat.creator_username}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>

                {selectedGroupChat && (
                  <button
                    onClick={() => setShowGroupInfoModal(true)}
                    className="px-3.5 py-1.5 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white rounded-xl transition flex items-center gap-1.5"
                  >
                    <UsersGroupIcon className="w-4 h-4 text-purple-400" />
                    <span>Group Info & Admins</span>
                  </button>
                )}
              </div>

              {/* Message History */}
              <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3">
                {loadingMessages ? (
                  <div className="p-8 text-center text-xs text-slate-400">Loading messages...</div>
                ) : messages.length > 0 ? (
                  messages.map((m) => {
                    const senderId = typeof m.sender === "object" ? m.sender.id : m.sender;
                    const isMe = user?.id === senderId;
                    const senderName = typeof m.sender === "object" ? m.sender.username : m.sender_username || `user${senderId}`;

                    return (
                      <div
                        key={m.id}
                        className={`flex gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}
                      >
                        {!isMe && (
                          <Link href={`/profile/${senderName}`} className="w-8 h-8 rounded-full bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center font-bold text-xs text-white mt-1">
                            {m.sender_profile_picture ? (
                              <img src={m.sender_profile_picture} alt={senderName} className="w-full h-full object-cover" />
                            ) : (
                              senderName.slice(0, 2).toUpperCase()
                            )}
                          </Link>
                        )}

                        <div className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${isMe ? "items-end" : "items-start"}`}>
                          {!isMe && selectedGroupChat && (
                            <span className="text-[11px] font-bold text-purple-400 px-1 mb-0.5">
                              @{senderName}
                            </span>
                          )}

                          {/* Announcement Banner */}
                          {m.is_announcement && (
                            <div className="mb-1 px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-extrabold rounded-full flex items-center gap-1">
                              <SparklesIcon className="w-3 h-3 text-amber-400" />
                              <span>ANNOUNCEMENT (@everyone)</span>
                            </div>
                          )}

                          <div
                            className={`p-3.5 rounded-2xl text-sm leading-relaxed shadow-md ${
                              m.is_announcement
                                ? "bg-gradient-to-r from-amber-600/30 via-slate-900 to-slate-900 border border-amber-500/40 text-white"
                                : isMe
                                ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white rounded-tr-sm"
                                : "bg-slate-900 border border-white/10 text-slate-100 rounded-tl-sm"
                            }`}
                          >
                            {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}

                            {/* Voice Note Player */}
                            {m.voice_note && (
                              <div className="flex items-center gap-3 mt-1 pt-1 min-w-[200px]">
                                <button
                                  type="button"
                                  onClick={() => togglePlayAudio(m.id, m.voice_note!)}
                                  className={`w-9 h-9 rounded-full flex items-center justify-center transition shadow-md ${
                                    isMe
                                      ? "bg-slate-950 text-cyan-400 hover:bg-slate-900"
                                      : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                                  }`}
                                >
                                  {playingAudioId === m.id ? (
                                    <PauseIcon className="w-4 h-4" />
                                  ) : (
                                    <PlayIcon className="w-4 h-4 ml-0.5" />
                                  )}
                                </button>
                                <div className="flex-1">
                                  <span className="text-xs font-bold tracking-wide flex items-center gap-1.5">
                                    🎙️ Voice Note
                                  </span>
                                  <div className="w-full h-1.5 bg-black/30 rounded-full mt-1.5 overflow-hidden">
                                    <div
                                      className={`h-full ${playingAudioId === m.id ? "bg-cyan-300 animate-pulse w-full" : "w-1/3 bg-white/40"}`}
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <span className="text-[10px] text-slate-500 px-1 mt-1">
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-12 text-center text-xs text-slate-500">
                    No messages here yet. Say hello or send a voice note!
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Recorded Audio Preview */}
              {recordedAudioBlob && (
                <div className="px-4 py-2 bg-slate-900 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => recordedAudioUrl && togglePlayAudio("preview", recordedAudioUrl)}
                      className="w-8 h-8 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center"
                    >
                      {playingAudioId === "preview" ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4 ml-0.5" />}
                    </button>
                    <span className="text-xs font-bold text-cyan-300">
                      🎙️ Voice Note Ready ({Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, "0")})
                    </span>
                  </div>
                  <button
                    onClick={cancelRecording}
                    className="p-1 text-slate-400 hover:text-red-400 transition"
                    title="Discard voice note"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-white/10 flex flex-col gap-2 bg-slate-950">
                {selectedGroupChat && isCurrentAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewMessage((prev) => `@everyone ${prev}`)}
                      className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-bold rounded-lg transition"
                    >
                      📢 Tag @everyone
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {isRecording ? (
                    <div className="flex-1 flex items-center justify-between px-4 py-3 bg-red-950/40 border border-red-500/40 rounded-2xl">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-xs font-bold text-red-300">
                          Recording Voice Note: {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, "0")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={cancelRecording}
                          className="px-3 py-1 bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-300 rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="px-3 py-1 bg-red-500 hover:bg-red-400 text-xs font-bold text-white rounded-lg"
                        >
                          Stop & Attach
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Type your message..."
                        className="flex-1 px-4 py-3 bg-slate-900 border border-white/10 rounded-2xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 transition"
                      />

                      {/* Mic Button */}
                      <button
                        type="button"
                        onClick={startRecording}
                        className="p-3 rounded-2xl bg-white/5 hover:bg-cyan-500/20 text-cyan-400 border border-white/10 transition"
                        title="Record Voice Note"
                      >
                        <MicIcon className="w-5 h-5" />
                      </button>

                      {/* Send Button */}
                      <button
                        type="submit"
                        disabled={submitting || (!newMessage.trim() && !recordedAudioBlob)}
                        className="p-3 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-slate-950 font-bold rounded-2xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center shrink-0"
                      >
                        <SendIcon className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <MessageIcon className="w-12 h-12 text-slate-700 mb-2" />
              <h3 className="font-bold text-white text-base">Conversations & Groups</h3>
              <p className="text-xs text-slate-400 max-w-xs mt-1">
                Select a direct message, joined group, or discover open public groups.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Join Public Group Confirmation Modal */}
      {joinGroupTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm glass-panel rounded-3xl p-6 border border-white/10 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="font-bold text-white text-base">Join {joinGroupTarget.name}?</h3>
              <button onClick={() => setJoinGroupTarget(null)} className="text-slate-400 hover:text-white">
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              By joining this group, you will automatically follow the group creator <strong className="text-cyan-400">@{joinGroupTarget.creator_username}</strong>.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setJoinGroupTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white bg-white/5 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmJoinGroup}
                className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 rounded-xl shadow-md"
              >
                Join & Follow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Direct Chat Modal */}
      {showNewDirectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 border border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="font-bold text-white text-base">Start Direct Message</h3>
              <button onClick={() => setShowNewDirectModal(false)} className="text-slate-400 hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl focus-within:border-cyan-400">
              <SearchIcon className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchUserQuery}
                onChange={(e) => handleUserSearch(e.target.value)}
                placeholder="Search by username or name..."
                className="w-full bg-transparent text-xs text-white outline-none"
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
              {(foundUsers.length > 0 ? foundUsers : myFollowers).map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleStartDirectChat(u.id)}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/10 text-left transition group"
                >
                  <div className="w-9 h-9 rounded-full bg-slate-800 overflow-hidden flex items-center justify-center font-bold text-xs text-white">
                    {u.profile_picture ? (
                      <img src={u.profile_picture} alt={u.username} className="w-full h-full object-cover" />
                    ) : (
                      u.username.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white group-hover:text-cyan-400">
                      {u.first_name ? `${u.first_name} ${u.last_name || ""}`.trim() : `@${u.username}`}
                    </p>
                    <p className="text-xs text-slate-400 font-mono">@{u.username}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Group Chat Modal */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 border border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-purple-400">
                <UsersGroupIcon className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">Create New Group</h3>
              </div>
              <button onClick={() => setShowCreateGroupModal(false)} className="text-slate-400 hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                  placeholder="e.g. AI Researchers & Creators"
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-purple-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">Description (Optional)</label>
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="What is this group about?"
                  className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-purple-400"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_public"
                  checked={isPublicGroup}
                  onChange={(e) => setIsPublicGroup(e.target.checked)}
                  className="rounded accent-purple-500"
                />
                <label htmlFor="is_public" className="text-xs text-slate-300 cursor-pointer">
                  Public Group (Discoverable by everyone)
                </label>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">
                  Invite Followers / Users (Sends Join Notification)
                </label>
                <input
                  type="text"
                  placeholder="Search followers..."
                  onChange={(e) => handleUserSearch(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-purple-400 mb-2"
                />

                <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                  {(foundUsers.length > 0 ? foundUsers : myFollowers).map((u) => {
                    const isSelected = selectedMemberIds.includes(u.id);
                    return (
                      <div
                        key={u.id}
                        onClick={() =>
                          setSelectedMemberIds((prev) =>
                            isSelected ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                          )
                        }
                        className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition ${
                          isSelected ? "bg-purple-500/20 border border-purple-500/40 text-purple-200" : "hover:bg-white/5 text-slate-300"
                        }`}
                      >
                        <span>@{u.username}</span>
                        {isSelected ? <CheckCircleIcon className="w-4 h-4 text-purple-400" /> : <span className="text-[11px] text-slate-500">+ Invite</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowCreateGroupModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!groupName.trim()}
                  className="px-5 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Group Info & Admin Management Modal */}
      {showGroupInfoModal && selectedGroupChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 border border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="font-bold text-white text-base">{selectedGroupChat.name}</h3>
              <button onClick={() => setShowGroupInfoModal(false)} className="text-slate-400 hover:text-white">
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {selectedGroupChat.description && (
              <p className="text-xs text-slate-300">{selectedGroupChat.description}</p>
            )}

            {/* Invite More Members */}
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Invite Followers / People</label>
              <input
                type="text"
                placeholder="Search user to invite..."
                onChange={(e) => handleUserSearch(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-purple-400 mb-2"
              />
              <div className="flex flex-col gap-1 max-h-28 overflow-y-auto">
                {(foundUsers.length > 0 ? foundUsers : myFollowers).map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-white/5 text-xs text-slate-300"
                  >
                    <span>@{u.username}</span>
                    <button
                      onClick={() => handleInviteMemberToGroup(u.id)}
                      className="px-2.5 py-1 bg-purple-500 hover:bg-purple-400 text-white font-bold text-[10px] rounded-lg"
                    >
                      Send Invite
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Members & Admin List */}
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">
                Members ({selectedGroupChat.members?.length || 1})
              </label>
              <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
                {selectedGroupChat.members?.map((m) => {
                  const isCreatorMember = m.id === selectedGroupChat.creator?.id;
                  const isAdminMember = selectedGroupChat.admins?.some((a) => a.id === m.id) || isCreatorMember;

                  return (
                    <div key={m.id} className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.02] border border-white/5">
                      <div className="w-7 h-7 rounded-full bg-slate-800 overflow-hidden flex items-center justify-center font-bold text-xs text-white">
                        {m.username.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs font-semibold text-white truncate max-w-[120px]">@{m.username}</span>

                      {/* Badges */}
                      {isCreatorMember ? (
                        <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                          Owner
                        </span>
                      ) : isAdminMember ? (
                        <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full font-bold">
                          Admin
                        </span>
                      ) : null}

                      {/* Creator Admin Actions */}
                      <div className="ml-auto flex items-center gap-1">
                        {selectedGroupChat.is_creator && !isCreatorMember && (
                          <button
                            type="button"
                            onClick={() => handleToggleAdmin(m.id, isAdminMember)}
                            className="px-2 py-0.5 text-[10px] font-semibold bg-white/10 hover:bg-white/20 text-purple-300 rounded-lg"
                          >
                            {isAdminMember ? "Demote" : "Make Admin"}
                          </button>
                        )}

                        {/* Kick Member (Admin/Creator only, cannot kick creator) */}
                        {isCurrentAdmin && !isCreatorMember && (
                          <button
                            type="button"
                            onClick={() => handleKickMember(m.id, m.username)}
                            className="p-1 text-slate-500 hover:text-red-400 transition"
                            title="Kick member"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                onClick={handleLeaveGroup}
                className="text-xs text-red-400 hover:text-red-300 font-bold"
              >
                Leave Group
              </button>
              <button
                onClick={() => setShowGroupInfoModal(false)}
                className="px-4 py-2 text-xs font-bold text-white bg-white/10 rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
