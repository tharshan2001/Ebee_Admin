import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authService } from '../services';
import type { UserProfileResponse } from '../types';
import type { AxiosError } from 'axios';

interface AuthState {
  user: UserProfileResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  register: (firstName: string, lastName: string, email: string, password: string, role?: 'ADMIN' | 'AGENT') => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  setUser: (user: UserProfileResponse | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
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
            role: (authData.role as 'ADMIN' | 'AGENT') || 'AGENT',
            status: 'active',
            createdAt: new Date().toISOString(),
          };
          console.log('[AuthStore] Setting user state:', user);
          set({
            user,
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

       register: async (firstName: string, lastName: string, email: string, password: string, role = 'AGENT') => {
         console.log('[AuthStore] Register started');
         set({ isLoading: true, error: null });
         try {
           const userData = await authService.register({ firstName, lastName, email, password, role });
           console.log('[AuthStore] Registration successful');
           const user: UserProfileResponse = {
             id: userData.id,
             name: `${firstName} ${lastName}`.trim(),
             email: userData.email,
             role: userData.role as 'ADMIN' | 'AGENT',
             status: 'active',
             createdAt: new Date().toISOString(),
           };
           set({
             user,
             isAuthenticated: true,
             isLoading: false,
           });
         } catch (error) {
           const axiosError = error as AxiosError<{message?: string}>;
          console.error('[AuthStore] Registration failed:', error);
          set({
            error: axiosError.response?.data?.message || 'Registration failed',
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
          set({
            user: null,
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
      partialize: (state) => ({ user: state.user }),
      onRehydrateStorage: () => (state) => {
        console.log('[AuthStore] Rehydrating, stored user:', state?.user);
        if (state?.user) {
          state.isAuthenticated = true;
        }
      },
    }
  )
);
