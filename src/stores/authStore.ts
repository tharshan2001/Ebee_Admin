import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authService } from '../services';
import { onSessionRenewed, setToken } from '../lib/session';
import type { UserProfileResponse, Role } from '../types';
import type { AxiosError } from 'axios';

interface AuthState {
  user: UserProfileResponse | null;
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
          setToken(authData.token || null);
          set({
            user,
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
          setToken(null);
          set({
            user: null,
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
      // Up to version 0 this also held the access token. Reading an old copy writes it back without the token.
      version: 1,
      migrate: (saved) => {
        const { user, isAuthenticated } = saved as Pick<AuthState, 'user' | 'isAuthenticated'>;
        return { user, isAuthenticated } as AuthState;
      },
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

// The cookie is shared by every tab, so another one may have signed in as someone else since.
onSessionRenewed((session) => {
  const { user } = useAuthStore.getState();
  if (!user || !session.userId) return;
  const role = (session.role as Role) || user.role;
  if (session.userId === user.id && role === user.role) return;
  const email = session.email || user.email;
  useAuthStore.setState({
    user: { ...user, id: session.userId, email, role, name: `${session.firstName || ''} ${session.lastName || ''}`.trim() || email },
  });
});
