import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import i18n from '../i18n';
const Ctx = createContext(null);
export const LEADERS = ['president', 'vice_president', 'coordinator'];
export const STAFF = [...LEADERS, 'district_officer', 'admin'];
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const refresh = useCallback(async () => {
    if (!localStorage.getItem('psf_token')) {
      setUser(null);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setUnread(data.unreadNotifications);
      if (data.user.language && !localStorage.getItem('psf_lang_manual')) i18n.changeLanguage(data.user.language);
    } catch {
      localStorage.removeItem('psf_token');
      setUser(null);
    }
  }, []);
  useEffect(() => {
    Promise.all([
      refresh(),
      api
        .get('/meta')
        .then((r) => setMeta(r.data))
        .catch(() => {}),
    ]).finally(() => setLoading(false));
  }, [refresh]);
  const login = (token, u) => {
    localStorage.setItem('psf_token', token);
    setUser(u);
    refresh();
  };
  const logout = () => {
    localStorage.removeItem('psf_token');
    setUser(null);
    window.location.href = '/';
  };
  const hasRole = (...roles) => !!user && roles.includes(user.role);
  return (
    <Ctx.Provider value={{ user, meta, loading, unread, setUnread, login, logout, refresh, hasRole, setUser }}>{children}</Ctx.Provider>
  );
}
export const useAuth = () => useContext(Ctx);
