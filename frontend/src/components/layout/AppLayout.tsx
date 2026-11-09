"use client";

import React, { useState, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { RightSidebar } from "./RightSidebar";
import { MobileNavbar } from "./MobileNavbar";
import { CreatePostModal } from "@/components/composer/CreatePostModal";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

interface AppLayoutProps {
  children: React.ReactNode;
  showRightSidebar?: boolean;
  onPostCreated?: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  showRightSidebar = true,
  onPostCreated,
}) => {
  const { isLoggedIn } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isLoggedIn) return;

    api.get("/users/notifications/unread-count/").then((res) => {
      if (res.ok && res.data) {
        setUnreadCount(res.data.unread_count || 0);
      }
    });
  }, [isLoggedIn]);

  const handlePostCreated = () => {
    if (onPostCreated) {
      onPostCreated();
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("postCreated"));
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex justify-center selection:bg-accent selection:text-on-accent transition-colors duration-150">
      <div className="w-full max-w-7xl flex flex-col md:flex-row justify-center relative">
        {/* Mobile Navigation */}
        <MobileNavbar
          onOpenCreateModal={() => setIsModalOpen(true)}
          unreadNotifications={unreadCount}
        />

        {/* Left Desktop Sidebar */}
        <div className="hidden md:block shrink-0">
          <Sidebar
            onOpenCreateModal={() => setIsModalOpen(true)}
            unreadNotifications={unreadCount}
          />
        </div>

        {/* Main Content Area */}
        <main className="flex-1 max-w-2xl min-h-screen border-r border-border pb-20 md:pb-10 min-w-0">
          {children}
        </main>

        {/* Right Desktop Sidebar */}
        {showRightSidebar && <RightSidebar />}

        {/* Floating Modal Post Composer */}
        <CreatePostModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onPostCreated={handlePostCreated}
        />
      </div>
    </div>
  );
};
