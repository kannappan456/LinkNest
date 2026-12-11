import { createContext, useState, useEffect, useCallback } from 'react';
import { authApi, getAuthToken, setAuthToken } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await authApi.me();
      setUser(data.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();

    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('linknest:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('linknest:unauthorized', handleUnauthorized);
  }, [loadUser]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    setAuthToken(data.token);
    setUser(data.user);
    return data;
  };

  const register = async (details) => {
    const data = await authApi.register(details);
    setAuthToken(data.token);
    setUser(data.user);
    return data;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  // Allows pages to push fresh user data into context without a full reload
  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
