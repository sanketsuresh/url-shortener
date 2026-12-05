import axios from 'axios';

const configuredApiUrl = process.env.REACT_APP_API_URL?.trim();

export const apiBaseUrl = (configuredApiUrl || 'http://localhost:5000').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function wakeBackend(): void {
  void Promise.resolve(api.get('/api/health')).catch(() => undefined);
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('snaplink_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      localStorage.removeItem('snaplink_token');
      window.dispatchEvent(new Event('snaplink:unauthorized'));
    }
    return Promise.reject(error);
  }
);
