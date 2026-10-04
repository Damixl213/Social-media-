"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getAccessToken, clearTokens, setTokens } from "@/lib/api";

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  bio?: string;
  profile_picture?: string | null;
  followers_count?: number;
  following_count?: number;
  is_staff?: boolean;
  is_superuser?: boolean;
  is_active?: boolean;
  is_premium?: boolean;
  prompts_used_this_month?: number;
  premium_until?: string | null;
}

export interface SubscriptionInfo {
  tier?: string;
  is_premium?: boolean;
  prompts_used_this_month?: number;
  premium_until?: string | null;
  can_use_bot?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  subscription: SubscriptionInfo | null;
  loading: boolean;
  isLoggedIn: boolean;
  login: (access: string, refresh?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      const [userRes, subRes] = await Promise.all([
        api.get<UserProfile>('/users/me/'),
        api.get<SubscriptionInfo>('/moderation/subscription/').catch(() => ({ ok: false, data: null })),
      ]);

      if (userRes.ok && userRes.data) {
        const subData = subRes.ok ? subRes.data : null;
        setUser({
          ...userRes.data,
          is_premium: subData?.is_premium || false,
          prompts_used_this_month: subData?.prompts_used_this_month || 0,
          premium_until: subData?.premium_until || null,
        });
        setSubscription(subData);
      } else {
        clearTokens();
        setUser(null);
        setSubscription(null);
      }
    } catch {
      setUser(null);
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  const login = async (access: string, refresh?: string) => {
    setTokens(access, refresh);
    setLoading(true);
    await fetchUserData();
  };

  const logout = () => {
    clearTokens();
    setUser(null);
    setSubscription(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        subscription,
        loading,
        isLoggedIn: !!user,
        login,
        logout,
        refreshUser: fetchUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
