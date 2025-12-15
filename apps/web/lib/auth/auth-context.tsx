'use client';

import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react';

/**
 * Auth context type definition
 *
 * Security: Access token is stored in memory (React state), NOT localStorage
 * This prevents XSS attacks from accessing the token.
 */
interface AuthContextType {
  /** The current access token (stored in memory only) */
  accessToken: string | null;
  /** Whether the user is authenticated */
  isAuthenticated: boolean;
  /** User information from the token (if available) */
  user: { id: string; email: string; name: string } | null;
  /** Login with access token */
  login: (token: string, user?: { id: string; email: string; name: string }) => void;
  /** Logout and clear state */
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * Auth Provider Component (AC3, AC4)
 *
 * Features:
 * - Access token stored in memory (NOT localStorage) per security requirements
 * - Login/logout methods for auth state management
 * - User information tracking
 * - Placeholder for token refresh logic
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ id: string; email: string; name: string } | null>(null);

  /**
   * Login - store access token in memory
   * Refresh token is handled via httpOnly cookie by the backend
   */
  const login = useCallback((token: string, userData?: { id: string; email: string; name: string }) => {
    setAccessToken(token);
    if (userData) {
      setUser(userData);
    }
    // TODO: Implement token refresh interval setup
    // The refresh token is in an httpOnly cookie, so we'd make a
    // call to /auth/refresh before the access token expires
  }, []);

  /**
   * Logout - clear auth state
   * The backend will clear the refresh token cookie
   */
  const logout = useCallback(async () => {
    setAccessToken(null);
    setUser(null);
    // Note: Call to logout API endpoint should be made by the caller
    // to clear the httpOnly refresh token cookie on the server
  }, []);

  const value = useMemo<AuthContextType>(() => ({
    accessToken,
    isAuthenticated: !!accessToken,
    user,
    login,
    logout,
  }), [accessToken, user, login, logout]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access auth context
 *
 * @throws Error if used outside AuthProvider
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Optional hook that returns null instead of throwing if outside AuthProvider
 * Useful for components that can work with or without auth
 */
export function useAuthOptional(): AuthContextType | null {
  return useContext(AuthContext);
}
