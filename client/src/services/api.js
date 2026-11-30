import axios from 'axios';

// In production the API is called on the same site ("/api"), and the host (Vercel)
// forwards it to the backend. That keeps the login cookie first-party.
// In development, set VITE_API_URL or use the dev proxy.
const baseURL = import.meta.env.PROD ? '/api' : import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL,
  withCredentials: true,
});

// An expired session sends the user back to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthCall = url.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthCall && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);

export default api;
