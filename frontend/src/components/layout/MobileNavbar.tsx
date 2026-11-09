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
import { ThemeToggle } from "@/components/ui/ThemeToggle";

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
      <header className="sticky top-0 z-40 w-full bg-bg/90 backdrop-blur-md border-b border-border flex items-center justify-between px-4 py-2.5 md:hidden transition-colors duration-150">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg overflow-hidden bg-surface border border-border p-0.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="LXAPP Logo" className="w-full h-full object-contain" />
          </div>        
        </Link>

        <div className="flex items-center gap-2">
          
          <Link
            href="/fact-check"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-full font-body"
          >
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>AI Bot</span>
          </Link>

          <Link
            href="/notifications"
            aria-label="Notifications"
            className="relative p-2 text-text-muted hover:text-text min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <BellIcon className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 bg-like text-on-accent text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Mobile Fixed Bottom Dock */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border flex items-center justify-around px-2 py-1.5 md:hidden shadow-lg transition-colors duration-150">
        {mobileNav.map((item, idx) => {
          const Icon = item.icon;
          const isActive = item.href && (pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)));

          if (item.isPrimary) {
            return (
              <button
                key={idx}
                type="button"
                onClick={item.action}
                aria-label="Create Post"
                className="w-11 h-11 rounded-2xl bg-accent hover:bg-accent-hover flex items-center justify-center text-on-accent shadow-sm active:scale-95 transition-all cursor-pointer min-h-[44px] min-w-[44px]"
              >
                <Icon className="w-5 h-5 stroke-[2.5]" />
              </button>
            );
          }

          return (
            <Link
              key={idx}
              href={item.href!}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center p-2 rounded-xl min-h-[44px] min-w-[44px] transition-colors ${
                isActive ? "text-accent font-semibold" : "text-text-muted hover:text-text"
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
