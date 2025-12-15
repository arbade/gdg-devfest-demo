'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Geolocation coordinates
 */
export interface GeoCoordinates {
  lat: number;
  lng: number;
}

/**
 * Geolocation state
 */
export interface GeolocationState {
  /** Current coordinates (null if not available) */
  coordinates: GeoCoordinates | null;
  /** Whether geolocation is currently loading */
  isLoading: boolean;
  /** Error message if geolocation failed */
  error: string | null;
  /** Whether the browser supports geolocation */
  isSupported: boolean;
}

/**
 * Geolocation options
 */
export interface UseGeolocationOptions {
  /** Whether to automatically request location on mount */
  autoRequest?: boolean;
  /** Whether to watch position continuously */
  watch?: boolean;
  /** Geolocation API options */
  enableHighAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number;
}

/**
 * useGeolocation - Hook for accessing browser geolocation
 *
 * Provides access to the browser's Geolocation API with loading
 * and error states.
 *
 * @example
 * ```tsx
 * const { coordinates, isLoading, error, requestLocation } = useGeolocation();
 *
 * if (coordinates) {
 *   console.log(`User is at ${coordinates.lat}, ${coordinates.lng}`);
 * }
 * ```
 */
export function useGeolocation(options: UseGeolocationOptions = {}) {
  const {
    autoRequest = false,
    watch = false,
    enableHighAccuracy = false,
    timeout = 10000,
    maximumAge = 0,
  } = options;

  const [state, setState] = useState<GeolocationState>({
    coordinates: null,
    isLoading: false,
    error: null,
    isSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
  });

  // Store watch ID for cleanup
  const watchIdRef = useRef<number | null>(null);

  /**
   * Handle successful geolocation
   */
  const handleSuccess = useCallback((position: GeolocationPosition) => {
    setState((prev) => ({
      ...prev,
      coordinates: {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      },
      isLoading: false,
      error: null,
    }));
  }, []);

  /**
   * Handle geolocation error
   */
  const handleError = useCallback((error: GeolocationPositionError) => {
    let message: string;

    switch (error.code) {
      case error.PERMISSION_DENIED:
        message = 'Location permission denied';
        break;
      case error.POSITION_UNAVAILABLE:
        message = 'Location unavailable';
        break;
      case error.TIMEOUT:
        message = 'Location request timed out';
        break;
      default:
        message = 'An unknown error occurred';
    }

    setState((prev) => ({
      ...prev,
      isLoading: false,
      error: message,
    }));
  }, []);

  /**
   * Request user's location
   */
  const requestLocation = useCallback(() => {
    if (!state.isSupported) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: 'Geolocation is not supported',
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      isLoading: true,
      error: null,
    }));

    const geoOptions: PositionOptions = {
      enableHighAccuracy,
      timeout,
      maximumAge,
    };

    if (watch) {
      // Clear any existing watch before starting new one
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      watchIdRef.current = navigator.geolocation.watchPosition(handleSuccess, handleError, geoOptions);
    } else {
      navigator.geolocation.getCurrentPosition(handleSuccess, handleError, geoOptions);
    }
  }, [state.isSupported, watch, enableHighAccuracy, timeout, maximumAge, handleSuccess, handleError]);

  // Cleanup watch on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  /**
   * Clear location data
   */
  const clearLocation = useCallback(() => {
    setState((prev) => ({
      ...prev,
      coordinates: null,
      error: null,
    }));
  }, []);

  // Auto-request location on mount if enabled
  useEffect(() => {
    if (autoRequest && state.isSupported) {
      requestLocation();
    }
  }, [autoRequest, state.isSupported, requestLocation]);

  return {
    ...state,
    requestLocation,
    clearLocation,
  };
}
