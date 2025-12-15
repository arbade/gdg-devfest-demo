import { renderHook, act } from '@testing-library/react';
import { AuthProvider, useAuth, useAuthOptional } from '@/lib/auth/auth-context';
import type { ReactNode } from 'react';

describe('AuthProvider and useAuth', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  describe('initial state', () => {
    it('should start with no access token', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.accessToken).toBeNull();
    });

    it('should start with isAuthenticated as false', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should start with no user', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.user).toBeNull();
    });
  });

  describe('login', () => {
    it('should store access token in state', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => {
        result.current.login('test-token-123');
      });

      expect(result.current.accessToken).toBe('test-token-123');
    });

    it('should set isAuthenticated to true after login', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => {
        result.current.login('test-token');
      });

      expect(result.current.isAuthenticated).toBe(true);
    });

    it('should store user data when provided', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      const userData = { id: '123', email: 'john@example.com', name: 'John Doe' };

      act(() => {
        result.current.login('test-token', userData);
      });

      expect(result.current.user).toEqual(userData);
    });

    it('should keep user as null if not provided', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => {
        result.current.login('test-token');
      });

      expect(result.current.user).toBeNull();
    });
  });

  describe('logout', () => {
    it('should clear access token on logout', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => {
        result.current.login('test-token');
      });

      expect(result.current.accessToken).toBe('test-token');

      act(() => {
        result.current.logout();
      });

      expect(result.current.accessToken).toBeNull();
    });

    it('should set isAuthenticated to false after logout', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => {
        result.current.login('test-token');
      });

      act(() => {
        result.current.logout();
      });

      expect(result.current.isAuthenticated).toBe(false);
    });

    it('should clear user data on logout', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      const userData = { id: '123', email: 'john@example.com', name: 'John Doe' };

      act(() => {
        result.current.login('test-token', userData);
      });

      act(() => {
        result.current.logout();
      });

      expect(result.current.user).toBeNull();
    });
  });

  describe('useAuth outside provider', () => {
    it('should throw error when useAuth is used outside AuthProvider', () => {
      // Suppress console.error for this test
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useAuth());
      }).toThrow('useAuth must be used within an AuthProvider');

      consoleSpy.mockRestore();
    });
  });

  describe('useAuthOptional', () => {
    it('should return context when inside provider', () => {
      const { result } = renderHook(() => useAuthOptional(), { wrapper });

      expect(result.current).not.toBeNull();
      expect(result.current?.isAuthenticated).toBe(false);
    });

    it('should return null when outside provider', () => {
      const { result } = renderHook(() => useAuthOptional());

      expect(result.current).toBeNull();
    });
  });
});
