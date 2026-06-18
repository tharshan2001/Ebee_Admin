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
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (email: string, password: string) => {
        console.log('[AuthStore] Login started');
        set({ isLoading: true, error: null });
        try {
          const authData = await authService.login({ email, password });
          console.log('[AuthStore] Login successful, authData:', authData);
          // Handle possibly undefined fields
          const user: UserProfileResponse = {
            id: authData.userId || '',
            name: `${authData.firstName || ''} ${authData.lastName || ''}`.trim() || email,
            email: authData.email || email,
            role: (authData.role as Role) || 'AGENT',
            status: 'active',
            createdAt: new Date().toISOString(),
          };
          const token = authData.token || null;
          (window as any).__AUTH_TOKEN__ = token;
          (window as any).__AUTH_ROLE__ = user.role;
          console.log('[AuthStore] Setting user state:', user);
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          });
          console.log('[AuthStore] State updated, isAuthenticated:', true);
        } catch (error) {
          const axiosError = error as AxiosError<{message?: string}>;
          console.error('[AuthStore] Login failed:', error);
          set({
            error: axiosError.response?.data?.message || 'Login failed',
            isLoading: false,
          });
          throw error;
        }
      },

       logout: async () => {
        console.log('[AuthStore] Logout started');
        try {
          await authService.logout();
        } catch {
          // Silently handle logout errors
        } finally {
          (window as any).__AUTH_TOKEN__ = null;
          (window as any).__AUTH_ROLE__ = null;
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
          console.log('[AuthStore] Logout complete');
        }
      },

      clearError: () => set({ error: null }),

      setUser: (user: UserProfileResponse | null) => {
        console.log('[AuthStore] setUser called, user:', user);
        set({ user, isAuthenticated: !!user });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, token: state.token }),
      onRehydrateStorage: () => (state) => {
        console.log('[AuthStore] Rehydrating, stored user:', state?.user);
        if (state?.user) {
          state.isAuthenticated = true;
          (window as any).__AUTH_TOKEN__ = state.token;
          (window as any).__AUTH_ROLE__ = state.user.role;
        }
      },
    }
  )
);
