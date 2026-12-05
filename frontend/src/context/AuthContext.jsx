import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from '../services/apiClient';
import { fetchCurrentUser, loginUser } from '../services/authService';
import { clearToken, getToken, isTokenExpired, saveToken } from '../utils/tokenStorage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');

  const logout = useCallback((notice = '') => {
    clearToken();
    setUser(null);
    if (notice) {
      setSessionMessage(notice);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await fetchCurrentUser();
    if (res?.success && res?.data) {
      setUser(res.data);
      return res.data;
    }
    return null;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      logout(msg || 'Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const token = getToken();
      if (!token || isTokenExpired(token)) {
        clearToken();
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const res = await fetchCurrentUser();
        if (active && res?.success && res?.data) {
          setUser(res.data);
        } else if (active) {
          clearToken();
          setUser(null);
        }
      } catch {
        if (active) {
          clearToken();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    setSessionMessage('');
    const response = await loginUser({ email, password });
    const token = response?.data?.token;
    const basicUser = response?.data?.user;

    if (!token || !basicUser) {
      throw new Error('Invalid login response received from server.');
    }

    saveToken(token, rememberMe);

    try {
      const meRes = await fetchCurrentUser();
      if (meRes?.success && meRes?.data) {
        setUser(meRes.data);
        return meRes.data;
      }
    } catch {
      // Fallback to basic user object returned by login if /me fails transiently
    }

    setUser(basicUser);
    return basicUser;
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionMessage,
      clearSessionMessage,
      login,
      logout,
      refreshUser,
      setUser,
    }),
    [user, isLoading, sessionMessage, clearSessionMessage, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
