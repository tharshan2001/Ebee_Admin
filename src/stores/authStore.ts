import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authService } from '../services';
import type { UserProfileResponse, Role } from '../types';
import type { AxiosError } from 'axios';

interface AuthState {
  user: UserProfileResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  setUser: (user: UserProfileResponse | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const authData = await authService.login({ email, password });
          // Handle possibly undefined fields
          const user: UserProfileResponse = {
            id: authData.userId || '',
            name: `${authData.firstName || ''} ${authData.lastName || ''}`.trim() || email,
            email: authData.email || email,
            role: (authData.role as Role) || 'AGENT',
            status: 'active',
            createdAt: new Date().toISOString(),
          };
          const w = window as unknown as Record<string, unknown>
          const token = authData.token || null;
          w.__AUTH_TOKEN__ = token;
          w.__AUTH_ROLE__ = user.role;
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          const axiosError = error as AxiosError<{message?: string}>;
          set({
            error: axiosError.response?.data?.message || 'Login failed',
            isLoading: false,
          });
          throw error;
        }
      },

       logout: async () => {
        try {
          await authService.logout();
        } catch {
          // Silently handle logout errors
        } finally {
          const w = window as unknown as Record<string, unknown>
          w.__AUTH_TOKEN__ = null;
          w.__AUTH_ROLE__ = null;
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
        }
      },

      clearError: () => set({ error: null }),

      setUser: (user: UserProfileResponse | null) => {
        set({ user, isAuthenticated: !!user });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token, isAuthenticated: state.isAuthenticated }),
      onRehydrateStorage: () => (state) => {
        if (state?.user) {
          const w = window as unknown as Record<string, unknown>
          w.__AUTH_TOKEN__ = state.token;
          w.__AUTH_ROLE__ = state.user.role;
        }
      },
    }
  )
);
