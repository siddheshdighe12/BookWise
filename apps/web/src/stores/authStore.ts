
import { create } from 'zustand';
import { ApiClient } from '@/lib/api';
import { disconnectChatSocket } from '@/lib/socket';
import { LoginInput, SignupInput, UserRole } from '@bookwise/shared';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatarUrl?: string;
  provider?: {
    id: string;
    businessName: string;
    isVerified: boolean;
  };
}

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSignupLoading: boolean;
  error: string | null;
  fieldErrors: Record<string, string[]>;

  login: (credentials: LoginInput) => Promise<boolean>;
  signup: (data: SignupInput) => Promise<boolean>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  setUser: (user: UserProfile | null, token: string | null) => void;
  clearError: () => void;
  clearFieldError: (field: string) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: typeof window !== 'undefined' ? localStorage.getItem('bw_token') : null,
  isAuthenticated: false,
  isLoading: true,
  isSignupLoading: false,
  error: null,
  fieldErrors: {},

  setUser: (user, token) => {
    if (token && typeof window !== 'undefined') {
      localStorage.setItem('bw_token', token);
    } else if (!token && typeof window !== 'undefined') {
      localStorage.removeItem('bw_token');
    }

    set({
      user,
      token,
      isAuthenticated: !!user,
      isLoading: false,
    });
  },

  clearError: () => set({ error: null, fieldErrors: {} }),

  clearFieldError: (field: string) =>
    set((state) => {
      const next = { ...state.fieldErrors };
      delete next[field];
      return { fieldErrors: next };
    }),

  login: async (credentials) => {
    set({ isLoading: true, error: null, fieldErrors: {} });

    try {
      const response = await ApiClient.post<{
        user: UserProfile;
        accessToken: string;
      }>('/auth/login', credentials);

      if (response.success && response.data) {
        const { user, accessToken } = response.data;

        if (typeof window !== 'undefined') {
          localStorage.setItem('bw_token', accessToken);
        }
        disconnectChatSocket();

        set({
          user,
          token: accessToken,
          isAuthenticated: true,
          isLoading: false,
          error: null,
          fieldErrors: {},
        });

        return true;
      }

      const fieldErrors: Record<string, string[]> = {};
      let generalError: string | null = null;

      if (response.error?.details && Array.isArray(response.error.details)) {
        for (const detail of response.error.details) {
          const field = detail.path || 'general';
          if (!fieldErrors[field]) fieldErrors[field] = [];
          fieldErrors[field].push(detail.message);
        }
      }

      if (response.error?.code === 'INVALID_CREDENTIALS') {
        generalError = 'Incorrect email or password. Please try again.';
      } else if (response.error?.code === 'VALIDATION_ERROR') {
        if (Object.keys(fieldErrors).length === 0) {
          generalError = 'Please check your email and password.';
        }
      } else {
        generalError = response.error?.message || 'Login failed. Please check your credentials.';
      }

      set({
        isLoading: false,
        error: generalError,
        fieldErrors,
      });

      return false;
    } catch {
      set({
        isLoading: false,
        error: 'Unable to connect to the server. Please check your connection.',
        fieldErrors: {},
      });

      return false;
    }
  },

  signup: async (data) => {
    set({
      isSignupLoading: true,
      error: null,
      fieldErrors: {},
    });

    try {
      const response = await ApiClient.post<{
        user: UserProfile;
        accessToken: string;
      }>('/auth/signup', data);

      if (response.success && response.data) {
        const { user, accessToken } = response.data;

        if (typeof window !== 'undefined') {
          localStorage.setItem('bw_token', accessToken);
        }
        disconnectChatSocket();

        set({
          user,
          token: accessToken,
          isAuthenticated: true,
          isSignupLoading: false,
          error: null,
          fieldErrors: {},
        });

        return true;
      }

      const fieldErrors: Record<string, string[]> = {};
      let generalError: string | null = null;

      if (response.error?.details && Array.isArray(response.error.details)) {
        for (const detail of response.error.details) {
          const field = detail.path || 'general';
          if (!fieldErrors[field]) fieldErrors[field] = [];
          fieldErrors[field].push(detail.message);
        }
      }

      if (response.error?.code === 'EMAIL_EXISTS') {
        fieldErrors.email = ['An account with this email already exists.'];
      } else if (response.error?.code === 'VALIDATION_ERROR') {
        if (Object.keys(fieldErrors).length === 0) {
          generalError = 'Please check the entered information and try again.';
        }
      } else {
        generalError = response.error?.message || 'Registration failed. Please try again.';
      }

      set({
        isSignupLoading: false,
        error: generalError,
        fieldErrors,
      });

      return false;
    } catch {
      set({
        isSignupLoading: false,
        error: 'Unable to connect to the server. Please try again.',
        fieldErrors: {},
      });

      return false;
    }
  },

  logout: async () => {
    try {
      await ApiClient.post('/auth/logout');
    } catch {
      // Continue cleanup even if server is unreachable.
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem('bw_token');
    }
    disconnectChatSocket();

    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      isSignupLoading: false,
      error: null,
    });
  },

  checkSession: async () => {
    set({ isLoading: true });

    const TRANSIENT_ERROR_CODES = new Set([
      'DATABASE_UNAVAILABLE',
      'AUTH_TEMPORARILY_UNAVAILABLE',
      'SERVICE_UNAVAILABLE',
      'NETWORK_ERROR',
    ]);

    try {
      const response = await ApiClient.get<{ user: UserProfile }>('/auth/me');

      if (response.success && response.data) {
        const activeToken =
          typeof window !== 'undefined'
            ? localStorage.getItem('bw_token')
            : null;

        set({
          user: response.data.user,
          token: activeToken,
          isAuthenticated: true,
          isLoading: false,
        });
      } else if (response.error?.code && TRANSIENT_ERROR_CODES.has(response.error.code)) {
        // Temporary database wake-up / 503 outage or network error: preserve existing token & session
        set({ isLoading: false });
      } else {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('bw_token');
        }

        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch {
      // Preserve existing token & session on unexpected network failures
      set({ isLoading: false });
    }
  },
}));
