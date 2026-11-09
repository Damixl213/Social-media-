"use client";

import React from "react";
import Link from "next/link";
import {
  HomeIcon,
  SearchIcon,
  ReelsIcon,
  MessageIcon,
  BellIcon,
  UserIcon,
} from "@/components/icons/Icons";
import { Badge } from "@/components/ui/Badge";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export interface NavigationProps {
  activeHref?: string;
  unreadNotifications?: number;
  unreadMessages?: number;
  onNavigate?: (href: string) => void;
  className?: string;
  items?: NavItem[];
}

export const Navigation: React.FC<NavigationProps> = ({
  activeHref = "/",
  unreadNotifications = 3,
  unreadMessages = 0,
  onNavigate,
  className = "",
  items,
}) => {
  const defaultItems: NavItem[] = [
    { label: "Home", href: "/", icon: HomeIcon },
    { label: "Explore", href: "/explore", icon: SearchIcon },
    { label: "Reels", href: "/reels", icon: ReelsIcon },
    {
      label: "Messages",
      href: "/messages",
      icon: MessageIcon,
      badgeCount: unreadMessages,
    },
    {
      label: "Notifications",
      href: "/notifications",
      icon: BellIcon,
      badgeCount: unreadNotifications,
    },
    { label: "Profile", href: "/profile", icon: UserIcon },
  ];

  const navItems = items || defaultItems;

  const handleClick = (e: React.MouseEvent, href: string) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate(href);
    }
  };

  return (
    <div className={`w-full ${className}`}>
      {/* =========================================
          DESKTOP SIDEBAR (>= 1024px)
          ========================================= */}
      <aside
        aria-label="Desktop navigation sidebar"
        className="hidden lg:flex flex-col w-64 xl:w-72 bg-bg border-r border-border min-h-screen p-4 select-none shrink-0"
      >
        {/* LXAPP Wordmark using Plus Jakarta Sans weight 800 */}
        <div className="px-3 py-4 mb-4">
          <Link
            href="/"
            onClick={(e) => handleClick(e, "/")}
            aria-label="LXAPP home"
            className="inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <span className="font-heading font-extrabold text-[26px] tracking-tight text-accent select-none">
              LXAPP
            </span>
            <span className="text-[10px] font-body font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-surface border border-border text-text-muted">
              v1.0
            </span>
          </Link>
        </div>

        {/* Navigation list */}
        <nav aria-label="Main menu" className="flex flex-col gap-1.5 flex-1">
          {navItems.map((item) => {
            const isActive = activeHref === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleClick(e, item.href)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between px-3.5 py-3 rounded-xl min-h-[44px] font-body text-[15px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer ${
                  isActive
                    ? "bg-accent/10 text-accent font-semibold"
                    : "text-text hover:bg-surface-hover hover:text-text font-normal"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative flex items-center justify-center">
                    <Icon
                      className={`w-5 h-5 ${
                        isActive ? "text-accent stroke-[2.5]" : "text-text"
                      }`}
                    />
                  </div>
                  <span>{item.label}</span>
                </div>

                {item.badgeCount && item.badgeCount > 0 ? (
                  <Badge count={item.badgeCount} />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* =========================================
          MOBILE BOTTOM TAB BAR (< 1024px)
          ========================================= */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border px-2 py-1.5 flex items-center justify-around select-none shadow-lg"
      >
        {navItems.map((item) => {
          const isActive = activeHref === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleClick(e, item.href)}
              aria-current={isActive ? "page" : undefined}
              aria-label={
                item.badgeCount && item.badgeCount > 0
                  ? `${item.label}, ${item.badgeCount} notifications`
                  : item.label
              }
              className={`flex flex-col items-center justify-center p-1.5 rounded-xl min-h-[44px] min-w-[44px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg cursor-pointer ${
                isActive
                  ? "text-accent font-semibold"
                  : "text-text-muted hover:text-text hover:bg-surface-hover"
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? "text-accent stroke-[2.5]" : "text-current"
                  }`}
                />
                {item.badgeCount && item.badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5">
                    <Badge count={item.badgeCount} />
                  </span>
                )}
              </div>
              <span className="text-[11px] font-body mt-1 leading-none">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
