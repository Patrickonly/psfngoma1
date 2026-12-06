import axios from 'axios';
// In dev Vite proxies /api → http://localhost:4000. In production set VITE_API_URL.
export const API_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';
export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 45000 });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('psf_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['Accept-Language'] = localStorage.getItem('psf_lang') || 'rw';
  return config;
});
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('psf_token') && !String(err.config?.url).includes('/auth/')) {
      localStorage.removeItem('psf_token');
      window.location.href = '/login?expired=1';
    }
    return Promise.reject(err);
  },
);
export function errMsg(e, fallback = 'Something went wrong') {
  const ax = e;
  return (
    ax?.response?.data?.message ||
    (ax?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the API running on port 4000?' : ax?.message) ||
    fallback
  );
}
/** Download a protected file (PDF) using the auth token. */
export async function downloadFile(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
/** Open a protected file in a new tab. */
export async function openFile(url) {
  const res = await api.get(url, { responseType: 'blob' });
  window.open(URL.createObjectURL(res.data), '_blank');
}
