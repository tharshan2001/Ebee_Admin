import axios, { type AxiosResponse, type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from '@/lib/toast';
import { endSession, getToken, isSessionRejected, renewSession } from '@/lib/session';
import { useAuthStore } from '@/stores/authStore';
import { isPageRequest, isServerFailure, requestName, usePageLoad } from '@/lib/pageLoad';

declare module 'axios' {
  export interface InternalAxiosRequestConfig {
    /** The page that was open when the request was sent. */
    page?: string;
  }
}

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
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Remove Content-Type for FormData requests to let browser set it with boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  config.page ??= window.location.pathname;
  return config;
});

const REASON_MAP: Record<number, string> = {
  401: 'session_expired',
  403: 'forbidden',
};

function isLoggedIn(): boolean {
  return !!getToken();
}

let lastRateLimitToastAt = 0;
const OFFLINE_TOAST = 'offline';
let offline = false;

/** One alert for every failed request, instead of a stack of identical toasts. */
function showOffline() {
  offline = true;
  toast.error("Couldn't reach server", { id: OFFLINE_TOAST, description: 'Check your connection and try again.', duration: Infinity });
}

api.interceptors.response.use(
  (response: AxiosResponse) => {
    if (offline) {
      offline = false;
      toast.dismiss(OFFLINE_TOAST);
    }
    if (isPageRequest(response.config.url, response.config.method)) usePageLoad.getState().recover(requestName(response.config.url));
    return response;
  },
  async (error: AxiosError) => {
    const { url, method, page } = (error.config ?? {}) as Partial<InternalAxiosRequestConfig>;
    if (page && page === window.location.pathname && isPageRequest(url, method) && isServerFailure(error)) {
      usePageLoad.getState().fail(requestName(url), page);
    }
    // The sign-in page says itself what went wrong, and keeps what was typed.
    if (url === '/auth/login') return Promise.reject(error);
    if (!error.response) {
      if (isLoggedIn()) {
        showOffline();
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
        endSession('forbidden');
        return Promise.reject(error);
      }
      if (useAuthStore.getState().user?.role === 'SUPER_ADMIN') {
        return Promise.reject(error);
      }
      if (isLoggedIn()) {
        toast.error('Access denied');
        return Promise.reject(error);
      }
      window.location.href = '/login?reason=forbidden';
    } else if (error.response.status === 401) {
      const request = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined;
      if (request && !request.retried) {
        request.retried = true;
        // Another request may have renewed the session while this one was on its way.
        const outdated = getToken() && request.headers.Authorization !== `Bearer ${getToken()}`;
        try {
          if (!outdated) await renewSession();
        } catch (refused) {
          if (isSessionRejected(refused)) endSession('session_expired');
          else showOffline();
          return Promise.reject(refused);
        }
        // Sent again through the interceptor above, which puts the new token on it.
        return api(request);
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
