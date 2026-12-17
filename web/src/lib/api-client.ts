import axios from "axios";

/**
 * Shared Axios instance for all browser API requests.
 * Always includes credentials (httpOnly JWT cookie) and handles 401 session expiry globally.
 */
export const apiClient = axios.create({
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== "undefined" &&
      error?.response?.status === 401 &&
      !window.location.pathname.startsWith("/auth") &&
      window.location.pathname !== "/"
    ) {
      try {
        localStorage.removeItem("user_data");
        window.dispatchEvent(new Event("user-auth-change"));
        window.dispatchEvent(new Event("auth-session-expired"));
      } catch {
        // Ignore storage errors
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
