"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  HomeIcon,
  SearchIcon,
  ReelsIcon,
  MessageIcon,
  BellIcon,
  SparklesIcon,
  UserIcon,
  PlusIcon,
} from "@/components/icons/Icons";

interface MobileNavbarProps {
  onOpenCreateModal?: () => void;
  unreadNotifications?: number;
}

export const MobileNavbar: React.FC<MobileNavbarProps> = ({ onOpenCreateModal, unreadNotifications = 0 }) => {
  const pathname = usePathname();
  const { user } = useAuth();

  const mobileNav = [
    { label: "Home", href: "/", icon: HomeIcon },
    { label: "Explore", href: "/explore", icon: SearchIcon },
    { label: "Create", action: onOpenCreateModal, icon: PlusIcon, isPrimary: true },
    { label: "Reels", href: "/reels", icon: ReelsIcon },
    { label: "Messages", href: "/messages", icon: MessageIcon },
    { label: "Profile", href: user?.username ? `/profile/${user.username}` : "/login", icon: UserIcon },
  ];

  return (
    <>
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-40 w-full glass-header flex items-center justify-between px-4 py-3 md:hidden">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-500 p-[1.5px]">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center font-extrabold text-cyan-400 text-sm">
              LX
            </div>
          </div>
          <span className="font-extrabold text-lg tracking-tight text-white">LXapp</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/fact-check"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold rounded-full"
          >
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>AI Bot</span>
          </Link>

          <Link href="/notifications" className="relative p-2 text-slate-300 hover:text-white">
            <BellIcon className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse" />
            )}
          </Link>
        </div>
      </header>

      {/* Mobile Fixed Bottom Dock */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 glass-header border-t border-white/10 flex items-center justify-around px-2 py-2 md:hidden">
        {mobileNav.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.href && (pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)));

          if (item.isPrimary) {
            return (
              <button
                key={idx}
                onClick={item.action}
                className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/30 active:scale-95 transition"
              >
                <Icon className="w-5 h-5 stroke-[2.5]" />
              </button>
            );
          }

          return (
            <Link
              key={idx}
              href={item.href!}
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition ${
                isActive ? "text-cyan-400" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-6 h-6" />
            </Link>
          );
        })}
      </nav>
    </>
  );
};
