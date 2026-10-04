"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  HomeIcon,
  SearchIcon,
  ReelsIcon,
  MessageIcon,
  BellIcon,
  ShieldCheckIcon,
  DiamondIcon,
  UserIcon,
  SettingsIcon,
  LogOutIcon,
  PlusIcon,
  SparklesIcon,
} from "@/components/icons/Icons";

interface SidebarProps {
  onOpenCreateModal?: () => void;
  unreadNotifications?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenCreateModal, unreadNotifications = 0 }) => {
  const pathname = usePathname();
  const { user, logout, isLoggedIn } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const navItems = [
    { label: "Home", href: "/", icon: HomeIcon },
    { label: "Explore", href: "/explore", icon: SearchIcon },
    { label: "Reels", href: "/reels", icon: ReelsIcon },
    { label: "Messages", href: "/messages", icon: MessageIcon },
    { label: "Fact-Checker AI", href: "/fact-check", icon: SparklesIcon, highlight: true },
    { 
      label: "Notifications", 
      href: "/notifications", 
      icon: BellIcon, 
      badge: unreadNotifications > 0 ? unreadNotifications : undefined 
    },
    { label: "Premium", href: "/dashboard", icon: DiamondIcon },
    { label: "Profile", href: user?.username ? `/profile/${user.username}` : "/profile", icon: UserIcon },
  ];

  if (user?.is_staff || user?.is_superuser) {
    navItems.push({ label: "Admin Panel", href: "/admin", icon: ShieldCheckIcon });
  }

  return (
    <aside className="sticky top-0 h-screen w-64 xl:w-72 flex flex-col justify-between border-r border-white/10 px-4 py-6 select-none">
      {/* Top Branding & Navigation */}
      <div className="flex flex-col gap-6">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 px-3 group">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-500 p-[2px] shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform duration-300">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
              <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400 text-xl tracking-tight">LX</span>
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tight text-white group-hover:text-cyan-400 transition-colors">LXapp</span>
            <span className="text-[10px] text-cyan-400 font-semibold tracking-wider uppercase -mt-1">Verified Social</span>
          </div>
        </Link>

        {/* Navigation Items */}
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.label}
                href={item.href}
                className={`relative flex items-center gap-4 px-4 py-3 rounded-2xl font-medium text-base transition-all duration-200 group ${
                  isActive
                    ? "bg-white/10 text-white font-semibold shadow-sm"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                }`}
              >
                <div className={`relative flex items-center justify-center ${isActive ? "text-cyan-400 scale-110" : "group-hover:scale-110"} transition-transform duration-200`}>
                  <Icon className="w-6 h-6" />
                  {item.badge ? (
                    <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </div>

                <span className="flex-1">{item.label}</span>

                {item.highlight && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-300 border border-cyan-500/30 rounded-full">
                    AI Bot
                  </span>
                )}

                {isActive && (
                  <span className="absolute right-2 w-1.5 h-6 bg-cyan-400 rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Create Post Button */}
        <button
          onClick={onOpenCreateModal}
          className="w-full mt-2 py-3.5 px-5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold rounded-2xl shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 transition-all duration-300 hover:shadow-cyan-500/40 hover:-translate-y-0.5 active:translate-y-0"
        >
          <PlusIcon className="w-5 h-5 stroke-[2.5]" />
          <span>Create Post</span>
        </button>
      </div>

      {/* Bottom User Pill */}
      {isLoggedIn && user ? (
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 border border-white/5 transition-all text-left group"
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-gradient-to-tr from-cyan-500 to-indigo-500 p-[1.5px] shrink-0">
              <div className="w-full h-full rounded-full bg-slate-900 overflow-hidden flex items-center justify-center">
                {user.profile_picture ? (
                  <img src={user.profile_picture} alt={user.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold text-white uppercase">{user.username.slice(0, 2)}</span>
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-white truncate">{user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username}</p>
                {user.is_premium && (
                  <span className="text-amber-400" title="Premium Subscriber">💎</span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate">@{user.username}</p>
            </div>
          </button>

          {/* User Popup Menu */}
          {showUserMenu && (
            <div className="absolute bottom-full left-0 mb-2 w-full glass-panel rounded-2xl shadow-2xl p-2 border border-white/10 flex flex-col gap-1 z-50 animate-fade-in">
              <Link
                href={`/profile/${user.username}`}
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <UserIcon className="w-4 h-4 text-slate-400" />
                <span>View Profile</span>
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <DiamondIcon className="w-4 h-4 text-cyan-400" />
                <span>Subscription & Billing</span>
              </Link>
              <div className="h-px bg-white/10 my-1" />
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  logout();
                }}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-400 hover:bg-red-500/10 transition-colors w-full text-left"
              >
                <LogOutIcon className="w-4 h-4" />
                <span>Log out @{user.username}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Link
            href="/login"
            className="w-full py-2.5 text-center text-sm font-semibold text-white bg-white/10 hover:bg-white/15 rounded-xl transition"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="w-full py-2.5 text-center text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-xl transition"
          >
            Sign up
          </Link>
        </div>
      )}
    </aside>
  );
};
