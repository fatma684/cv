const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem('careerpilot_access_token');
}

export function setStoredTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem('careerpilot_access_token', accessToken);
  if (refreshToken) {
    window.localStorage.setItem('careerpilot_refresh_token', refreshToken);
  }
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem('careerpilot_access_token');
  window.localStorage.removeItem('careerpilot_refresh_token');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { raw?: boolean } = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let errorMessage = `HTTP ${res.status}`;
    let details: unknown = null;
    try {
      const json = await res.json();
      details = json;
      errorMessage = Array.isArray(json.message)
        ? json.message.join(', ')
        : json.message || errorMessage;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(res.status, errorMessage, details);
  }

  if (options.raw) {
    return res as unknown as T;
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

/** Downloads an authenticated file (PDF/DOCX export) under a readable name, keeping non-Latin titles. */
export async function downloadFile(path: string, title: string, ext: 'pdf' | 'docx') {
  const res = await apiFetch<Response>(path, { raw: true });
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[\\/:*?"<>|]/g, '_').trim() || 'document'}.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

export { API_BASE };
