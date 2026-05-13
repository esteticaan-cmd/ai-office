'use client';

const STORAGE_KEY = 'ai-office.token';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(STORAGE_KEY);
}

export function setToken(v: string | null) {
  if (typeof window === 'undefined') return;
  if (v) window.localStorage.setItem(STORAGE_KEY, v);
  else window.localStorage.removeItem(STORAGE_KEY);
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);

  const res = await fetch(`/api/proxy${path}`, { ...init, headers });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${txt}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
