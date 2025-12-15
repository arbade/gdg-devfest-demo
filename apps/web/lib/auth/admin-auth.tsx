import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useAuth } from './auth-context';

/**
 * JWT Payload interface with role field
 */
interface JWTPayload {
  sub: string;
  email: string;
  role?: string;
  iat: number;
  exp: number;
}

/**
 * Decode JWT token to extract payload (client-side only)
 * Note: This is for UI purposes only. Server-side validation is required for security.
 */
function decodeToken(token: string): JWTPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }

    const payload = parts[1];
    const decodedPayload = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodedPayload) as JWTPayload;
  } catch (error) {
    console.error('Failed to decode JWT token:', error);
    return null;
  }
}

/**
 * Check if user has admin role
 */
export function isAdmin(token: string | null): boolean {
  if (!token) return false;

  const payload = decodeToken(token);
  return payload?.role === 'admin' || payload?.role === 'super_admin';
}

/**
 * Admin Authentication Guard Hook
 *
 * Checks if current user is authenticated and has admin role
 * Redirects non-admin users to regular login
 */
export function useAdminAuth() {
  const { accessToken, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      // Not authenticated - redirect to admin login
      router.push('/admin');
      setIsLoading(false);
      return;
    }

    if (!accessToken) {
      // No token - redirect to admin login
      router.push('/admin');
      setIsLoading(false);
      return;
    }

    // Check if user has admin role
    const hasAdminRole = isAdmin(accessToken);
    setIsAdminUser(hasAdminRole);

    if (!hasAdminRole) {
      // User doesn't have admin role - redirect to regular login with error
      logout();
      router.push('/?error=admin_required');
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  }, [accessToken, isAuthenticated, logout, router]);

  return {
    isLoading,
    isAdminUser,
    accessToken,
  };
}

/**
 * Admin Route Guard Component
 *
 * Wraps admin pages to ensure only admin users can access them
 * Shows loading state while checking authentication
 */
export function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoading, isAdminUser } = useAdminAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  if (!isAdminUser) {
    return null; // Will redirect in useAdminAuth
  }

  return <>{children}</>;
}
