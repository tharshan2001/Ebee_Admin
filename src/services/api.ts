import axios, { type AxiosResponse, type AxiosError } from 'axios';
import { toast } from '@/lib/toast';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
if (import.meta.env.DEV && !import.meta.env.VITE_API_URL) {
  // Vite injects .env.development at startup; this branch only fires
  // if someone deleted both .env and .env.development. Loud warning
  // beats a silent baseURL of `undefined` that axios would treat as
  // a relative URL pointing at the dev server.
  console.warn(
    '[Ebee] VITE_API_URL is not set; falling back to "/api". Copy .env.example to .env.local to set it explicitly.'
  );
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  // Attach Bearer token for authenticated endpoints
  const token = (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ as string;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Remove Content-Type for FormData requests to let browser set it with boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const REASON_MAP: Record<number, string> = {
  401: 'session_expired',
  403: 'forbidden',
};

function isLoggedIn(): boolean {
  return !!(window as unknown as Record<string, unknown>).__AUTH_TOKEN__;
}

let lastRateLimitToastAt = 0;
const OFFLINE_TOAST = 'offline';
let offline = false;

api.interceptors.response.use(
  (response: AxiosResponse) => {
    if (offline) {
      offline = false;
      toast.dismiss(OFFLINE_TOAST);
    }
    return response;
  },
  async (error: AxiosError) => {
    if (!error.response) {
      if (isLoggedIn()) {
        // One alert for every failed request, instead of a stack of identical toasts.
        offline = true;
        toast.error("Couldn't reach server", { id: OFFLINE_TOAST, description: 'Check your connection and try again.', duration: Infinity });
      } else {
        window.location.href = '/login?reason=network_error';
      }
    } else if (error.response.status === 429) {
      const now = Date.now();
      if (now - lastRateLimitToastAt > 5000) {
        toast.error('Too many requests. Slow down.');
        lastRateLimitToastAt = now;
      }
    } else if (error.response.status === 403) {
      const data = error.response.data as { message?: string };
      if (data?.message?.includes('IP is not whitelisted')) {
        if (isLoggedIn()) {
          toast.error('Access denied. IP not whitelisted.');
          return Promise.reject(error);
        }
        const w = window as unknown as Record<string, unknown>
        w.__AUTH_TOKEN__ = null;
        w.__AUTH_ROLE__ = null;
        localStorage.removeItem('auth-storage');
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login?reason=forbidden';
        }
        return Promise.reject(error);
      }
      const role = (window as unknown as Record<string, unknown>).__AUTH_ROLE__ as string;
      if (role === 'SUPER_ADMIN') {
        return Promise.reject(error);
      }
      if (isLoggedIn()) {
        toast.error('Access denied');
        return Promise.reject(error);
      }
      window.location.href = '/login?reason=forbidden';
    } else if (error.response.status === 401) {
      const originalRequest = error.config;
      if (originalRequest && originalRequest.url !== '/auth/refresh' && originalRequest.url !== '/auth/login') {
        if (!isRefreshing) {
          isRefreshing = true;
          try {
            const { authService } = await import('./authService');
            const result = await authService.refreshToken();
            const newToken = result.token;
            if (newToken) {
              (window as unknown as Record<string, unknown>).__AUTH_TOKEN__ = newToken;
              processQueue(null, newToken);
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              return api(originalRequest);
            }
          } catch (refreshError) {
            processQueue(refreshError, null);
            const w = window as unknown as Record<string, unknown>;
            w.__AUTH_TOKEN__ = null;
            w.__AUTH_ROLE__ = null;
            localStorage.removeItem('auth-storage');
            if (!window.location.pathname.startsWith('/login')) {
              window.location.href = '/login?reason=session_expired';
            }
            return Promise.reject(refreshError);
          } finally {
            isRefreshing = false;
          }
        } else {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((token) => {
            if (originalRequest) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              return api(originalRequest);
            }
          });
        }
      }
      if (isLoggedIn()) {
        return Promise.reject(error);
      }
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login?reason=session_expired';
      }
    } else {
      if (isLoggedIn()) {
        return Promise.reject(error);
      }
      const reason = REASON_MAP[error.response.status];
      if (reason) {
        window.location.href = `/login?reason=${reason}`;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
