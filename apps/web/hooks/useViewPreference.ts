'use client';

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'restaurant-discovery-view-mode';

export type ViewMode = 'list' | 'map';

/**
 * useViewPreference - Hook for persisting view mode preference
 *
 * Stores the user's preferred view mode (list/map) in localStorage
 * and syncs across tabs.
 *
 * @example
 * ```tsx
 * const { viewMode, setViewMode } = useViewPreference('list');
 * ```
 */
export function useViewPreference(defaultMode: ViewMode = 'list') {
  const [viewMode, setViewModeState] = useState<ViewMode>(defaultMode);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load from localStorage on mount (client-side only)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'list' || stored === 'map') {
        setViewModeState(stored);
      }
    } catch {
      // localStorage not available (SSR or privacy mode)
    }
    setIsHydrated(true);
  }, []);

  // Sync across tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'list' || e.newValue === 'map')) {
        setViewModeState(e.newValue);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // localStorage not available
    }
  }, []);

  return {
    viewMode,
    setViewMode,
    isHydrated,
  };
}
