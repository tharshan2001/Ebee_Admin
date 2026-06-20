import axios, { type AxiosResponse, type AxiosError } from 'axios';
import { toast } from '@/lib/toast';

const API_BASE_URL = import.meta.env.VITE_API_URL;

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

const REASON_MAP: Record<number, string> = {
  401: 'session_expired',
  403: 'forbidden',
};

let lastRateLimitToastAt = 0;

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    if (!error.response) {
      window.location.href = '/login?reason=network_error';
    } else if (error.response.status === 429) {
      const now = Date.now();
      if (now - lastRateLimitToastAt > 5000) {
        toast.error('Too many requests. Please slow down and try again.');
        lastRateLimitToastAt = now;
      }
    } else if (error.response.status === 403) {
      const data = error.response.data as { message?: string };
      if (data?.message?.includes('IP is not whitelisted')) {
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
      window.location.href = '/login?reason=forbidden';
    } else {
      const reason = REASON_MAP[error.response.status];
      if (reason) {
        window.location.href = `/login?reason=${reason}`;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
