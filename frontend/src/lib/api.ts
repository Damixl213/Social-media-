// frontend/src/lib/api.ts

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token') || localStorage.getItem('access') || null;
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
}

export async function fetchJSON<T = any>(path: string, opts: RequestInit = {}): Promise<ApiResponse<T>> {
  const fullUrl = normalizeApiPath(path);
  const authHeaders = getAuthHeaders();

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

  let errorMsg = '';
  if (!res.ok) {
    if (parsed && typeof parsed === 'object') {
      errorMsg = parsed.detail || parsed.error || parsed.message || (Object.values(parsed)[0] as string) || `Request failed with status ${res.status}`;
      if (Array.isArray(errorMsg)) errorMsg = errorMsg[0];
    } else {
      errorMsg = String(parsed || `Request failed with status ${res.status}`);
    }
  }

  return {
    ok: res.ok,
    status: res.status,
    data: parsed as T,
    error: errorMsg || undefined,
  };
}

export async function postForm<T = any>(path: string, formData: FormData, auth = true): Promise<ApiResponse<T>> {
  const fullUrl = normalizeApiPath(path);
  const headers = auth ? getAuthHeaders() : {};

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

  let errorMsg = '';
  if (!res.ok) {
    if (parsed && typeof parsed === 'object') {
      errorMsg = parsed.detail || parsed.error || parsed.message || (Object.values(parsed)[0] as string) || `Request failed with status ${res.status}`;
      if (Array.isArray(errorMsg)) errorMsg = errorMsg[0];
    } else {
      errorMsg = String(parsed || `Request failed with status ${res.status}`);
    }
  }

  return {
    ok: res.ok,
    status: res.status,
    data: parsed as T,
    error: errorMsg || undefined,
  };
}

export const api = {
  get: <T = any>(path: string) => fetchJSON<T>(path, { method: 'GET' }),
  post: <T = any>(path: string, body?: any) => fetchJSON<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T = any>(path: string, body?: any) => fetchJSON<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T = any>(path: string) => fetchJSON<T>(path, { method: 'DELETE' }),
  postForm: <T = any>(path: string, formData: FormData) => postForm<T>(path, formData, true),
};