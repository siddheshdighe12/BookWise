import { ApiResponse } from '@bookwise/shared';

function resolveApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

  // In production browser deployments (e.g. Vercel -> Render), route REST API requests through
  // the frontend's first-party /api/v1 rewrite proxy so refreshToken cookies remain first-party
  // for Safari ITP and strict privacy browsers unless explicitly opted out.
  if (typeof window !== 'undefined') {
    if (configured.startsWith('/')) {
      return configured.replace(/\/+$/, '');
    }
    if (process.env.NEXT_PUBLIC_USE_API_PROXY === 'true') {
      return '/api/v1';
    }
    const hostname = window.location?.hostname;
    if (
      process.env.NODE_ENV === 'production' &&
      hostname &&
      hostname !== 'localhost' &&
      hostname !== '127.0.0.1' &&
      process.env.NEXT_PUBLIC_USE_API_PROXY !== 'false'
    ) {
      return '/api/v1';
    }
  }

  return configured;
}

const API_BASE_URL = resolveApiBaseUrl();

export interface RefreshResult {
  token: string | null;
  shouldClearAuth: boolean;
  error?: {
    code: string;
    message: string;
  };
}

let refreshPromise: Promise<RefreshResult> | null = null;

export async function executeTokenRefresh(): Promise<RefreshResult> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async (): Promise<RefreshResult> => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      let json: any = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }

      if (res.ok && json?.success && json?.data?.accessToken) {
        const newToken = json.data.accessToken as string;
        if (typeof window !== 'undefined') {
          localStorage.setItem('bw_token', newToken);
        }
        return { token: newToken, shouldClearAuth: false };
      }

      // Only clear auth state on genuine authentication/authorization rejection (401/403)
      if (res.status === 401 || res.status === 403) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('bw_token');
        }
        return {
          token: null,
          shouldClearAuth: true,
          error: json?.error || {
            code: res.status === 403 ? 'FORBIDDEN' : 'UNAUTHORIZED',
            message: 'Session expired. Please sign in again.',
          },
        };
      }

      // Preserve token on temporary unavailability (503 DATABASE_UNAVAILABLE, 5xx, etc.)
      return {
        token: null,
        shouldClearAuth: false,
        error: json?.error || {
          code: res.status === 503 ? 'DATABASE_UNAVAILABLE' : 'SERVICE_UNAVAILABLE',
          message: 'Service is temporarily unavailable. Please try again shortly.',
        },
      };
    } catch {
      // Preserve token on network errors or temporary connection failures
      return {
        token: null,
        shouldClearAuth: false,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the server. Please check your connection.',
        },
      };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export class ApiClient {
  static async request<T = any>(
    endpoint: string,
    options: RequestInit = {},
    isRetry = false
  ): Promise<ApiResponse<T>> {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    let token = typeof window !== 'undefined' ? localStorage.getItem('bw_token') : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });

      const isAuthEndpoint =
        endpoint.includes('/auth/login') ||
        endpoint.includes('/auth/signup') ||
        endpoint.includes('/auth/refresh');

      // Auto-refresh token on 401 Unauthorized (bounded to a single retry to prevent loops)
      if (response.status === 401 && !isAuthEndpoint && !isRetry) {
        const refreshResult = await executeTokenRefresh();
        if (refreshResult.token) {
          // Retry request once with newly obtained token
          return this.request<T>(endpoint, options, true);
        }

        // Preserve transient 503/network error context instead of masking it as a 401
        if (!refreshResult.shouldClearAuth && refreshResult.error) {
          return {
            success: false,
            error: refreshResult.error,
          } as ApiResponse<T>;
        }
      }

      const data = await response.json();
      return data as ApiResponse<T>;
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error.message || 'Unable to reach the server. Please check your connection.',
        },
      };
    }
  }

  static get<T>(endpoint: string, options?: RequestInit) {
    return this.request<T>(endpoint, { method: 'GET', ...options });
  }

  static post<T>(endpoint: string, body?: any, options?: RequestInit) {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  static put<T>(endpoint: string, body?: any, options?: RequestInit) {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  static patch<T>(endpoint: string, body?: any, options?: RequestInit) {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
  }

  static delete<T>(endpoint: string, options?: RequestInit) {
    return this.request<T>(endpoint, { method: 'DELETE', ...options });
  }
}
