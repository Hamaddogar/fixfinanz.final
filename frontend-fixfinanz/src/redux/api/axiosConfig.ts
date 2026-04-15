"use client";
import axios, { AxiosInstance } from "axios";
import {
  setLocalStorage,
  getLocalStorage,
  removeLocalStorage,
} from "@/utils/auth";

// Types
interface RequestConfig {
  url: string;
  method: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

// Cache for pending requests to prevent duplicates
const pendingRequests = new Map<string, Promise<unknown>>();

// Generate a unique key for request caching
const generateRequestKey = (config: RequestConfig): string => {
  const { url, method, params, data } = config;
  return `${method}:${url}:${JSON.stringify(params)}:${JSON.stringify(data)}`;
};

// On some transitions (especially immediately after login/impersonation), the UI can
// start firing API requests before localStorage has the token available.
// A hard refresh "fixes" it because localStorage is populated by then.
// To avoid silent first-load failures, we wait briefly for the token to appear.
const waitForLocalStorageValue = (
  key: string,
  timeoutMs = 800,
  intervalMs = 50,
): Promise<string | null> => {
  if (typeof window === "undefined") return Promise.resolve(null);

  const existing = window.localStorage.getItem(key);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const v = window.localStorage.getItem(key);
      if (v) {
        clearInterval(timer);
        resolve(v);
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        clearInterval(timer);
        resolve(null);
      }
    }, intervalMs);
  });
};

const getCookieValue = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.substring(name.length + 1));
};

const api: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "*/*",
  },
  // Increase timeout to reduce "timeout 30000 exceeded" errors on heavy endpoints (e.g. lead detail).
  // If needed, we can later move to per-request timeouts.
  timeout: 60000, // 60 second timeout
});

// Request interceptor for API calls
api.interceptors.request.use(
  async (config) => {
    // Attach bearer token if present; otherwise recover from common post-login race conditions.
    let token = getLocalStorage("token") || getLocalStorage("access_token");

    // If we find a legacy access_token, normalize it to token for the rest of the app.
    if (!getLocalStorage("token") && token) {
      try {
        setLocalStorage("token", token);
      } catch {
        // ignore storage errors
      }
    }

    // Fallback: token cookie (set via nookies in authSlice)
    if (!token) {
      const cookieToken = getCookieValue("token");
      if (cookieToken) {
        token = cookieToken;
        // Best-effort: persist so other parts of the app relying on localStorage also work.
        try {
          setLocalStorage("token", cookieToken);
        } catch {
          // ignore storage errors
        }
      }
    }

    // If still no token, wait briefly if it looks like we're in an auth transition.
    if (!token) {
      const hasUser = Boolean(getLocalStorage("user"));
      const hasTokenCookie = Boolean(getCookieValue("token"));
      if (hasUser || hasTokenCookie) {
        token =
          (await waitForLocalStorageValue("token")) ||
          (await waitForLocalStorageValue("access_token"));
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Add request deduplication for GET requests
    if (config.method === 'get') {
      const requestKey = generateRequestKey({
        url: config.url || '',
        method: config.method,
        params: config.params
      });

      // If the same request is already pending, return the existing promise
      if (pendingRequests.has(requestKey)) {
        return Promise.reject({
          isDeduped: true,
          originalRequest: pendingRequests.get(requestKey)
        });
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for API calls
api.interceptors.response.use(
  (response) => {
    // Clear the pending request cache for this request
    if (response.config.method === 'get') {
      const requestKey = generateRequestKey({
        url: response.config.url || '',
        method: response.config.method,
        params: response.config.params
      });
      pendingRequests.delete(requestKey);
    }
    return response;
  },
  async (error) => {
    // Handle login flow race conditions
    if (error.isLoginFlow) {
      // This is a race condition during login flow, silently reject without causing logout
      return Promise.reject(error);
    }

    // Handle deduped requests
    if (error.isDeduped && error.originalRequest) {
      try {
        return await error.originalRequest;
      } catch (dedupedError) {
        return Promise.reject(dedupedError);
      }
    }

    const originalRequest = error.config;

    // Clear pending request on error
    if (originalRequest?.method === 'get') {
      const requestKey = generateRequestKey({
        url: originalRequest.url || '',
        method: originalRequest.method,
        params: originalRequest.params
      });
      pendingRequests.delete(requestKey);
    }

    // Check if this is a login request - don't interfere with login flow
    if (originalRequest?.url?.includes("/auth/login") || 
        originalRequest?.url?.includes("/auth/register") ||
        originalRequest?.url?.includes("/auth/refresh")) {
      return Promise.reject(error);
    }

    // Handle 401 errors - only auto-logout if token is truly expired
    if (error.response?.status === 401 && !originalRequest?._retry) {
      originalRequest._retry = true;

      const token = getLocalStorage("token");
      
      // If no token, just reject (already logged out)
      if (!token) {
        return Promise.reject(error);
      }

      // Check if token is actually expired by decoding it
      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          const currentTime = Math.floor(Date.now() / 1000);
          
          // Only logout if token is actually expired
          if (payload.exp && payload.exp < currentTime) {
            console.log('Token is expired, logging out');
            removeLocalStorage("token");
            removeLocalStorage("refreshToken");
            removeLocalStorage("user");
            removeLocalStorage("loginTime");
            // Also clear any impersonation/admin backup state to avoid half-logged-in UI
            removeLocalStorage("admin_token");
            removeLocalStorage("admin_user");
            removeLocalStorage("admin_refresh_token");
            removeLocalStorage("previous_token");
            removeLocalStorage("previous_user");
            removeLocalStorage("previous_refresh_token");
            removeLocalStorage("isImpersonating");

            if (typeof window !== "undefined") {
              try {
                window.sessionStorage.setItem('logout_reason', 'expired');
                window.sessionStorage.removeItem("visitorId");
              } catch {
                // ignore
              }
            }
            
            if (typeof document !== 'undefined') {
              document.cookie = 'token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
              document.cookie = 'userData=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
            }
            
            if (typeof window !== "undefined" && !window.location.pathname.includes('/login')) {
              window.location.href = "/login";
            }
            return Promise.reject(error);
          } else {
            console.log('Token not expired, 401 from other reason');
          }
        }
      } catch (e) {
        console.log('Could not decode token:', e);
      }
    }

    return Promise.reject(error);
  }
);

// Enhanced API request method with caching
const makeRequest = async <T>(config: RequestConfig): Promise<T> => {
  if (config.method === 'GET') {
    const requestKey = generateRequestKey(config);
    
    // Check if request is already pending
    if (pendingRequests.has(requestKey)) {
      return pendingRequests.get(requestKey) as Promise<T>;
    }

    // Create new request and cache it
    const request = api.request(config).then(response => response.data);
    pendingRequests.set(requestKey, request);
    
    try {
      const result = await request;
      pendingRequests.delete(requestKey);
      return result;
    } catch (error) {
      pendingRequests.delete(requestKey);
      throw error;
    }
  }

  // For non-GET requests, make normal request
  const response = await api.request(config);
  return response.data;
};

export default api;
export { makeRequest };
