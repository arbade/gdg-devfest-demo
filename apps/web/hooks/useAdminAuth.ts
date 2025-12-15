import { useCallback } from 'react';

import { logoutUser } from '@/lib/api/auth';
import { useAuth } from '@/lib/auth/auth-context';

/**
 * Admin Authentication Hook
 *
 * Provides admin-specific authentication utilities including
 * forced logout handling and token refresh integration
 */
export function useAdminAuth() {
  const { logout: contextLogout, accessToken } = useAuth();

  /**
   * Handle admin logout - clear auth context and redirect
   */
  const logout = useCallback(async () => {
    try {
      // Call backend logout to clear httpOnly refresh cookie
      await logoutUser();
    } catch (error) {
      // Continue with client-side logout even if backend fails
      console.warn('Backend logout failed, proceeding with client logout:', error);
    } finally {
      // Clear client-side auth state
      contextLogout();
      // Redirect to admin login page
      window.location.href = '/admin';
    }
  }, [contextLogout]);

  /**
   * Handle authentication errors (401/403)
   * Automatically logs out user on auth failures
   */
  const handleAuthError = useCallback((error: any) => {
    if (error?.status === 401 || error?.status === 403) {
      console.warn('Authentication error, logging out:', error);
      logout();
      return true; // Error was handled
    }
    return false; // Error was not auth-related
  }, [logout]);

  /**
   * Refresh access token using httpOnly cookie
   * Note: This is a placeholder - actual refresh is handled by API calls
   * with credentials: 'include' to send the httpOnly refresh cookie
   */
  const refreshToken = useCallback(async () => {
    try {
      // Token refresh happens automatically on API calls
      // with credentials: 'include' in fetch requests
      // If refresh fails, the API will return 401 and handleAuthError will logout
      return true;
    } catch (error) {
      handleAuthError(error);
      return false;
    }
  }, [handleAuthError]);

  return {
    accessToken,
    logout,
    handleAuthError,
    refreshToken,
  };
}
