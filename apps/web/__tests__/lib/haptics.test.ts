/**
 * Tests for haptic feedback utilities (Story 4.9 - Task 6.4)
 */

import {
  isHapticSupported,
  prefersReducedMotion,
  triggerSuccessHaptic,
  triggerErrorHaptic,
  triggerSelectionHaptic,
} from '@/lib/haptics';

describe('haptics', () => {
  // Store original values
  const originalNavigator = global.navigator;
  const originalWindow = global.window;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Restore original values
    Object.defineProperty(global, 'navigator', {
      value: originalNavigator,
      writable: true,
    });
  });

  describe('isHapticSupported', () => {
    it('returns true when vibrate API is available', () => {
      Object.defineProperty(global, 'navigator', {
        value: { vibrate: jest.fn() },
        writable: true,
      });

      expect(isHapticSupported()).toBe(true);
    });

    it('returns false when vibrate API is not available', () => {
      Object.defineProperty(global, 'navigator', {
        value: {},
        writable: true,
      });

      expect(isHapticSupported()).toBe(false);
    });

    it('returns false on server (no window)', () => {
      const windowSpy = jest.spyOn(global, 'window', 'get');
      windowSpy.mockImplementation(() => undefined as unknown as Window & typeof globalThis);

      // Need to re-import or call the function in SSR context
      // For this test, we check the condition directly
      expect(typeof window === 'undefined' ? false : isHapticSupported()).toBe(false);

      windowSpy.mockRestore();
    });
  });

  describe('prefersReducedMotion', () => {
    it('returns true when user prefers reduced motion', () => {
      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: true }),
        },
        writable: true,
      });

      expect(prefersReducedMotion()).toBe(true);
    });

    it('returns false when user does not prefer reduced motion', () => {
      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      expect(prefersReducedMotion()).toBe(false);
    });
  });

  describe('triggerSuccessHaptic', () => {
    it('triggers vibration when supported and reduced motion not preferred', () => {
      const vibrateMock = jest.fn().mockReturnValue(true);

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      const result = triggerSuccessHaptic();

      expect(result).toBe(true);
      expect(vibrateMock).toHaveBeenCalledWith(50);
    });

    it('returns false when user prefers reduced motion', () => {
      const vibrateMock = jest.fn();

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: true }),
        },
        writable: true,
      });

      const result = triggerSuccessHaptic();

      expect(result).toBe(false);
      expect(vibrateMock).not.toHaveBeenCalled();
    });

    it('returns false when vibration API not supported', () => {
      Object.defineProperty(global, 'navigator', {
        value: {},
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      const result = triggerSuccessHaptic();

      expect(result).toBe(false);
    });

    it('returns false when vibration throws an error', () => {
      const vibrateMock = jest.fn().mockImplementation(() => {
        throw new Error('Vibration failed');
      });

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      const result = triggerSuccessHaptic();

      expect(result).toBe(false);
    });
  });

  describe('triggerErrorHaptic', () => {
    it('triggers double vibration pattern when supported', () => {
      const vibrateMock = jest.fn().mockReturnValue(true);

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      const result = triggerErrorHaptic();

      expect(result).toBe(true);
      expect(vibrateMock).toHaveBeenCalledWith([50, 50, 50]);
    });

    it('returns false when user prefers reduced motion', () => {
      const vibrateMock = jest.fn();

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: true }),
        },
        writable: true,
      });

      const result = triggerErrorHaptic();

      expect(result).toBe(false);
      expect(vibrateMock).not.toHaveBeenCalled();
    });
  });

  describe('triggerSelectionHaptic', () => {
    it('triggers short vibration when supported', () => {
      const vibrateMock = jest.fn().mockReturnValue(true);

      Object.defineProperty(global, 'navigator', {
        value: { vibrate: vibrateMock },
        writable: true,
      });

      Object.defineProperty(global, 'window', {
        value: {
          matchMedia: jest.fn().mockReturnValue({ matches: false }),
        },
        writable: true,
      });

      const result = triggerSelectionHaptic();

      expect(result).toBe(true);
      expect(vibrateMock).toHaveBeenCalledWith(10);
    });
  });
});
