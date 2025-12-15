/**
 * Haptic Feedback Utilities (Story 4.9 - Task 4)
 *
 * Provides haptic feedback for mobile devices that support the Vibration API.
 * Respects user preferences for reduced motion.
 */

/**
 * Check if the device supports haptic feedback via the Vibration API
 */
export function isHapticSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'vibrate' in navigator;
}

/**
 * Check if user prefers reduced motion
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Trigger a success haptic pattern (short vibration)
 * Used for positive confirmations like booking success
 *
 * @returns true if haptic was triggered, false otherwise
 */
export function triggerSuccessHaptic(): boolean {
  // Skip if reduced motion preferred
  if (prefersReducedMotion()) {
    return false;
  }

  // Check for vibration API support
  if (!isHapticSupported()) {
    return false;
  }

  try {
    // Short success pattern: 50ms vibrate
    // This is subtle and appropriate for a "success" event
    navigator.vibrate(50);
    return true;
  } catch {
    // Silently fail - haptic feedback is optional
    return false;
  }
}

/**
 * Trigger an error haptic pattern (double vibration)
 * Used for error states or warnings
 *
 * @returns true if haptic was triggered, false otherwise
 */
export function triggerErrorHaptic(): boolean {
  // Skip if reduced motion preferred
  if (prefersReducedMotion()) {
    return false;
  }

  // Check for vibration API support
  if (!isHapticSupported()) {
    return false;
  }

  try {
    // Double short vibration pattern: vibrate-pause-vibrate
    navigator.vibrate([50, 50, 50]);
    return true;
  } catch {
    // Silently fail - haptic feedback is optional
    return false;
  }
}

/**
 * Trigger a selection haptic pattern (very short tap)
 * Used for selection interactions like tapping buttons
 *
 * @returns true if haptic was triggered, false otherwise
 */
export function triggerSelectionHaptic(): boolean {
  // Skip if reduced motion preferred
  if (prefersReducedMotion()) {
    return false;
  }

  // Check for vibration API support
  if (!isHapticSupported()) {
    return false;
  }

  try {
    // Very short tap: 10ms vibrate
    navigator.vibrate(10);
    return true;
  } catch {
    // Silently fail - haptic feedback is optional
    return false;
  }
}
