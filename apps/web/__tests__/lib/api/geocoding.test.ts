/**
 * Tests for Geocoding API utilities
 * 
 * Note: The actual geocoding functions have rate limiting built in
 * which makes unit testing tricky. These tests focus on the interface
 * and error handling behavior rather than timing.
 */

import { createDebouncedGeocoder, AddressInput, GeocodingResult } from '@/lib/api/geocoding';

describe('Geocoding API Types and Utilities', () => {
  describe('AddressInput interface', () => {
    it('should accept valid address structure', () => {
      const address: AddressInput = {
        street: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94102',
        country: 'US',
      };

      expect(address.street).toBe('123 Main St');
      expect(address.city).toBe('San Francisco');
      expect(address.state).toBe('CA');
      expect(address.postalCode).toBe('94102');
      expect(address.country).toBe('US');
    });
  });

  describe('GeocodingResult interface', () => {
    it('should accept valid geocoding result structure', () => {
      const result: GeocodingResult = {
        lat: 37.7749,
        lng: -122.4194,
        displayName: '123 Main St, San Francisco, CA',
        confidence: 0.9,
      };

      expect(result.lat).toBe(37.7749);
      expect(result.lng).toBe(-122.4194);
      expect(result.displayName).toBe('123 Main St, San Francisco, CA');
      expect(result.confidence).toBe(0.9);
    });
  });

  describe('createDebouncedGeocoder', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('creates a debounced function with default delay', () => {
      const callback = jest.fn();
      const debouncedGeocode = createDebouncedGeocoder();

      expect(typeof debouncedGeocode).toBe('function');
    });

    it('creates a debounced function with custom delay', () => {
      const callback = jest.fn();
      const debouncedGeocode = createDebouncedGeocoder(1000);

      expect(typeof debouncedGeocode).toBe('function');
    });

    it('debounces multiple rapid calls', () => {
      const callback = jest.fn();
      const debouncedGeocode = createDebouncedGeocoder(500);

      const address: AddressInput = {
        street: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94102',
        country: 'US',
      };

      // Call multiple times rapidly
      debouncedGeocode(address, callback);
      debouncedGeocode(address, callback);
      debouncedGeocode(address, callback);

      // Callback shouldn't be called immediately
      expect(callback).not.toHaveBeenCalled();
    });

    it('clears previous timeout on subsequent calls', () => {
      const callback = jest.fn();
      const debouncedGeocode = createDebouncedGeocoder(500);

      const address1: AddressInput = {
        street: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94102',
        country: 'US',
      };

      const address2: AddressInput = {
        street: '456 Oak Ave',
        city: 'Los Angeles',
        state: 'CA',
        postalCode: '90001',
        country: 'US',
      };

      // First call
      debouncedGeocode(address1, callback);

      // After 300ms, second call
      jest.advanceTimersByTime(300);
      debouncedGeocode(address2, callback);

      // The first timeout should be cleared
      // After 200ms more (500ms total from first call, but only 200ms from second)
      jest.advanceTimersByTime(200);
      
      // Still shouldn't have been called (only 200ms since second call)
      expect(callback).not.toHaveBeenCalled();
    });
  });
});

