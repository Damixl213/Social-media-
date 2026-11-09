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
import { ThemeToggle } from "@/components/ui/ThemeToggle";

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
    { label: "Vision AI (Roboflow)", href: "/analyze", icon: SparklesIcon },
    { 
      label: "Notifications", 
      href: "/notifications", 
      icon: BellIcon, 
      badge: unreadNotifications > 0 ? unreadNotifications : undefined 
    },
    { label: "Design System", href: "/design-system", icon: SparklesIcon },
    { label: "Settings", href: "/settings", icon: SettingsIcon },
    { label: "Premium", href: "/dashboard", icon: DiamondIcon },
    { label: "Profile", href: user?.username ? `/profile/${user.username}` : "/profile", icon: UserIcon },
  ];

  if (user?.is_staff || user?.is_superuser) {
    navItems.push({ label: "Admin Panel", href: "/admin", icon: ShieldCheckIcon });
  }

  return (
    <aside className="sticky top-0 h-screen w-64 xl:w-72 flex flex-col justify-between border-r border-border bg-bg px-4 py-6 select-none transition-colors duration-150">
      {/* Top Branding & Navigation */}
      <div className="flex flex-col gap-6">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-3 px-2 group">
          <div className="relative w-9 h-9 rounded-xl overflow-hidden shadow-sm group-hover:scale-105 transition-transform duration-200 shrink-0 bg-surface border border-border p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="LXAPP Logo" className="w-full h-full object-contain" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-heading font-extrabold text-xl tracking-tight text-accent select-none leading-tight">
              LXAPP
            </span>
            <span className="text-[9px] font-body font-semibold tracking-wider uppercase text-text-muted">
              Sentinel 4.2
            </span>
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
                className={`relative flex items-center gap-4 px-4 py-3 rounded-2xl font-medium text-base transition-colors duration-150 group ${
                  isActive
                    ? "bg-accent/10 text-accent font-semibold shadow-xs"
                    : "text-text-muted hover:bg-surface-hover hover:text-text"
                }`}
              >
                <div className={`relative flex items-center justify-center ${isActive ? "text-accent stroke-[2.5]" : "text-current"}`}>
                  <Icon className="w-5 h-5" />
                  {item.badge ? (
                    <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 min-w-[18px] h-[18px] bg-like text-on-accent text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums shadow-xs">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </div>

                <span className="flex-1 font-body text-[15px]">{item.label}</span>

                {item.highlight && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-accent/10 text-accent border border-accent/20 rounded-full font-body">
                    AI Bot
                  </span>
                )}

                {isActive && (
                  <span className="absolute right-2 w-1.5 h-6 bg-accent rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Create Post Button */}
        <button
          onClick={onOpenCreateModal}
          className="w-full mt-2 py-3 px-5 bg-accent hover:bg-accent-hover text-on-accent font-body font-medium rounded-2xl shadow-sm flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <PlusIcon className="w-5 h-5 stroke-[2.5]" />
          <span>Create Post</span>
        </button>
      </div>

      {/* Bottom Area: Theme Toggle & User Info */}
      <div className="flex flex-col gap-3">
        {/* Theme Toggle in Sidebar */}

        {/* User Pill */}
        {isLoggedIn && user ? (
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-surface-hover border border-border bg-surface transition-colors text-left group cursor-pointer"
            >
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-accent/15 border border-border shrink-0 flex items-center justify-center text-accent font-bold">
                {user.profile_picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.profile_picture} alt={user.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold uppercase text-sm">{user.username.slice(0, 2)}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-text truncate font-heading">{user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username}</p>
                  {user.is_premium && (
                    <span className="text-accent" title="Premium Subscriber">💎</span>
                  )}
                </div>
                <p className="text-xs text-text-muted truncate font-body">@{user.username}</p>
              </div>
            </button>

            {/* User Popup Menu */}
            {showUserMenu && (
              <div className="absolute bottom-full left-0 mb-2 w-full bg-surface rounded-2xl shadow-2xl p-2 border border-border flex flex-col gap-1 z-50 animate-fade-in font-body">
                <Link
                  href={`/profile/${user.username}`}
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-text hover:bg-surface-hover transition-colors"
                >
                  <UserIcon className="w-4 h-4 text-text-muted" />
                  <span>View Profile</span>
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-text hover:bg-surface-hover transition-colors"
                >
                  <DiamondIcon className="w-4 h-4 text-accent" />
                  <span>Subscription & Billing</span>
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-text hover:bg-surface-hover transition-colors"
                >
                  <SettingsIcon className="w-4 h-4 text-accent" />
                  <span>Settings & Theme</span>
                </Link>
                <div className="h-px bg-border my-1" />
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                  }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-like hover:bg-like/10 transition-colors w-full text-left cursor-pointer"
                >
                  <LogOutIcon className="w-4 h-4" />
                  <span>Log out @{user.username}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2 font-body">
            <Link
              href="/login"
              className="w-full py-2.5 text-center text-sm font-semibold text-text bg-surface hover:bg-surface-hover border border-border rounded-xl transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="w-full py-2.5 text-center text-sm font-semibold text-on-accent bg-accent hover:bg-accent-hover rounded-xl transition-colors"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
};
