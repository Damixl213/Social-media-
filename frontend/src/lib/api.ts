// frontend/src/lib/api.ts

import { clientCache } from './cache';

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token') || localStorage.getItem('access') || null;
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('refresh') || null;
}

export function setTokens(access: string, refresh?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('token', access);
  localStorage.setItem('access', access);
  if (refresh) {
    localStorage.setItem('refresh', refresh);
  }
}

export function clearTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('access');
  localStorage.removeItem('refresh');
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function normalizeApiPath(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean.startsWith('/api/')) return `${API_BASE}${clean}`;
  return `${API_BASE}/api${clean}`;
}

export interface ApiResponse<T = any> {
  ok: boolean;
  status: number;
  data: T;
  error?: string;
  isCached?: boolean;
}

// Global promise to de-duplicate simultaneous token refresh calls
let refreshPromise: Promise<string | null> | null = null;

/**
 * Silently refreshes the access token using the stored refresh token.
 * Prevents multiple parallel refresh requests across concurrent components.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/token/refresh/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh: refreshToken }),
      });

      if (!res.ok) {
        clearTokens();
        return null;
      }

      const data = await res.json();
      if (data && data.access) {
        setTokens(data.access, data.refresh || refreshToken);
        return data.access;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Checks if a response indicates an expired or invalid token
 */
function isTokenError(status: number, parsed: any): boolean {
  if (status !== 401) return false;
  if (!parsed) return true;
  const detail = String(parsed.detail || parsed.error || parsed.code || '');
  return (
    detail.toLowerCase().includes('token') ||
    detail.toLowerCase().includes('not valid') ||
    parsed.code === 'token_not_valid'
  );
}

/**
 * Catches technical Django/DRF messages like "Given token not valid for any token type"
 * and sanitizes them into user-friendly messages.
 */
function sanitizeErrorMessage(msg: string): string {
  if (!msg) return 'An unexpected error occurred.';
  if (
    msg.includes('Given token not valid') ||
    msg.includes('token_not_valid') ||
    msg.includes('Token is invalid or expired')
  ) {
    return 'Your session has expired. Please sign in again.';
  }
  return msg;
}

export async function fetchJSON<T = any>(
  path: string, 
  opts: RequestInit = {}, 
  retryCount = 0
): Promise<ApiResponse<T>> {
  const fullUrl = normalizeApiPath(path);
  const authHeaders = getAuthHeaders();

  try {
    const res = await fetch(fullUrl, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(opts.headers || {}),
      },
    });

    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    // Auto-refresh token if 401 or token invalid, then retry transparently
    if (retryCount === 0 && isTokenError(res.status, parsed) && getRefreshToken()) {
      const newAccess = await refreshAccessToken();
      if (newAccess) {
        return fetchJSON<T>(path, opts, retryCount + 1);
      }
    }

    let errorMsg = '';
    if (!res.ok) {
      if (parsed && typeof parsed === 'object') {
        errorMsg = parsed.detail || parsed.error || parsed.message || (Object.values(parsed)[0] as string) || `Request failed with status ${res.status}`;
        if (Array.isArray(errorMsg)) errorMsg = errorMsg[0];
      } else {
        errorMsg = String(parsed || `Request failed with status ${res.status}`);
      }
      errorMsg = sanitizeErrorMessage(errorMsg);
    }

    return {
      ok: res.ok,
      status: res.status,
      data: parsed as T,
      error: errorMsg || undefined,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null as any,
      error: 'Network connection issue. Please check your internet connection.',
    };
  }
}

export async function postForm<T = any>(
  path: string, 
  formData: FormData, 
  auth = true, 
  retryCount = 0
): Promise<ApiResponse<T>> {
  const fullUrl = normalizeApiPath(path);
  const headers = auth ? getAuthHeaders() : {};

  try {
    const res = await fetch(fullUrl, {
      method: 'POST',
      headers,
      body: formData,
    });

    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    if (auth && retryCount === 0 && isTokenError(res.status, parsed) && getRefreshToken()) {
      const newAccess = await refreshAccessToken();
      if (newAccess) {
        return postForm<T>(path, formData, auth, retryCount + 1);
      }
    }

    let errorMsg = '';
    if (!res.ok) {
      if (parsed && typeof parsed === 'object') {
        errorMsg = parsed.detail || parsed.error || parsed.message || (Object.values(parsed)[0] as string) || `Request failed with status ${res.status}`;
        if (Array.isArray(errorMsg)) errorMsg = errorMsg[0];
      } else {
        errorMsg = String(parsed || `Request failed with status ${res.status}`);
      }
      errorMsg = sanitizeErrorMessage(errorMsg);
    }

    return {
      ok: res.ok,
      status: res.status,
      data: parsed as T,
      error: errorMsg || undefined,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null as any,
      error: 'Network upload error. Please check your connection.',
    };
  }
}

export const api = {
  get: <T = any>(path: string) => fetchJSON<T>(path, { method: 'GET' }),
  post: <T = any>(path: string, body?: any) => fetchJSON<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T = any>(path: string, body?: any) => fetchJSON<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T = any>(path: string) => fetchJSON<T>(path, { method: 'DELETE' }),
  postForm: <T = any>(path: string, formData: FormData) => postForm<T>(path, formData, true),

  /**
   * Cache-Catching GET Request:
   * 1. Returns cached response immediately if available.
   * 2. Fetches fresh data from the server.
   * 3. If server returns an error or network is offline, "catches" the error and returns cached data.
   */
  getCached: async <T = any>(
    path: string, 
    ttlMs: number = 3 * 60 * 1000, 
    forceRefresh: boolean = false
  ): Promise<ApiResponse<T>> => {
    const cacheKey = `api_${path}`;
    const cached = clientCache.get<T>(cacheKey);

    if (!forceRefresh && cached !== null) {
      return {
        ok: true,
        status: 200,
        data: cached,
        isCached: true,
      };
    }

    const res = await fetchJSON<T>(path, { method: 'GET' });
    if (res.ok && res.data) {
      clientCache.set(cacheKey, res.data, ttlMs);
      return res;
    }

    // Cache-catching fallback: If fresh fetch failed, return valid or stale cached data
    const fallbackData = cached ?? clientCache.getStaleFallback<T>(cacheKey);
    if (fallbackData !== null) {
      return {
        ok: true,
        status: 200,
        data: fallbackData,
        isCached: true,
      };
    }

    return res;
  },
};