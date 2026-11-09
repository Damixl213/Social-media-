"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getAccessToken, clearTokens, setTokens } from "@/lib/api";
import { clientCache } from "@/lib/cache";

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
  const [user, setUser] = useState<UserProfile | null>(() => {
    // Cache catching: Initial state hydration from client cache if available
    return clientCache.get<UserProfile>("auth_user");
  });
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(() => {
    return clientCache.get<SubscriptionInfo>("auth_sub");
  });
  const [loading, setLoading] = useState(true);

  const fetchUserData = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setSubscription(null);
      clientCache.delete("auth_user");
      clientCache.delete("auth_sub");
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
        const fullUser: UserProfile = {
          ...userRes.data,
          is_premium: subData?.is_premium || false,
          prompts_used_this_month: subData?.prompts_used_this_month || 0,
          premium_until: subData?.premium_until || null,
        };

        setUser(fullUser);
        setSubscription(subData);

        // Cache catching: save user & subscription state for fast hydration
        clientCache.set("auth_user", fullUser, 15 * 60 * 1000);
        if (subData) {
          clientCache.set("auth_sub", subData, 15 * 60 * 1000);
        }
      } else if (userRes.status === 401) {
        // Only clear authentication if token was definitively rejected and unrefreshable
        clearTokens();
        clientCache.delete("auth_user");
        clientCache.delete("auth_sub");
        setUser(null);
        setSubscription(null);
      }
      // If it's a network error (status 0) or server 500, preserve cached session!
    } catch {
      // Preserve cached session on network exceptions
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
    clientCache.delete("auth_user");
    clientCache.delete("auth_sub");
    clientCache.clear();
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
