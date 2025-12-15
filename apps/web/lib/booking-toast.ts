/**
 * Booking Toast Utilities (Story 4.9 - Task 2)
 *
 * Provides enhanced toast notifications for booking operations
 * with haptic feedback, navigation actions, and proper accessibility.
 */

import { toast } from 'sonner';

import { triggerSuccessHaptic, triggerErrorHaptic } from './haptics';

/**
 * Options for showing a booking success toast
 */
export interface BookingSuccessToastOptions {
  /** The confirmation code for the reservation */
  confirmationCode: string;
  /** The name of the restaurant */
  restaurantName: string;
  /** The reservation ID for navigation */
  reservationId: string;
  /** Callback to navigate to reservation details */
  onViewDetails?: () => void;
}

/**
 * Show a booking success toast with all Story 4.9 enhancements:
 * - Green success styling (AC1)
 * - Confirmation code and restaurant name (AC1)
 * - Auto-dismiss after 5 seconds (AC2 - configured in provider)
 * - Clickable action to view details (AC3)
 * - Haptic feedback on mobile (AC5)
 * - Accessible with role="status" (AC6 - Sonner default)
 *
 * @param options - Toast configuration options
 * @returns The toast ID for potential dismissal
 */
export function showBookingSuccessToast(options: BookingSuccessToastOptions): string | number {
  const { confirmationCode, restaurantName, reservationId, onViewDetails } = options;

  // Trigger haptic feedback on mobile devices (AC5)
  triggerSuccessHaptic();

  // Show success toast with enhanced options (AC1, AC2, AC3)
  // Use timestamp suffix for unique ID to handle edge cases (Issue #5 fix)
  return toast.success('Reservation Confirmed!', {
    description: `${restaurantName} • Code: ${confirmationCode}`,
    duration: 5000,
    // AC3: Clickable action to view reservation details
    action: onViewDetails
      ? {
          label: 'View Details',
          onClick: onViewDetails,
        }
      : undefined,
    // Add unique ID with timestamp to prevent deduplication issues
    id: `booking-success-${reservationId}-${Date.now()}`,
  });
}

/**
 * Show a booking error toast with haptic feedback
 *
 * @param message - The error message to display
 * @param description - Optional description for the error
 * @returns The toast ID for potential dismissal
 */
export function showBookingErrorToast(message: string, description?: string): string | number {
  // Trigger error haptic feedback on mobile devices
  triggerErrorHaptic();

  return toast.error(message, {
    description,
    duration: 5000,
  });
}

/**
 * Show a booking warning toast (e.g., for slot conflicts)
 *
 * @param message - The warning message to display
 * @param description - Optional description for the warning
 * @returns The toast ID for potential dismissal
 */
export function showBookingWarningToast(message: string, description?: string): string | number {
  return toast.warning(message, {
    description,
    duration: 5000,
  });
}

/**
 * Dismiss a specific toast by ID
 *
 * @param toastId - The ID of the toast to dismiss
 */
export function dismissBookingToast(toastId: string | number): void {
  toast.dismiss(toastId);
}

/**
 * Dismiss all booking-related toasts
 */
export function dismissAllBookingToasts(): void {
  toast.dismiss();
}

/**
 * Options for validation error toast (Story 4.13 - AC7)
 */
export interface ValidationErrorToastOptions {
  /** Error message to display */
  message: string;
  /** Optional description */
  description?: string;
  /** Optional action to fix the error */
  action?: {
    label: string;
    onClick: () => void;
  };
}

/**
 * Show a validation error toast (Story 4.13 - AC7)
 *
 * Used for form validation errors and minor issues that don't block the flow.
 *
 * @param options - Toast configuration options
 * @returns The toast ID for potential dismissal
 */
export function showValidationErrorToast(options: ValidationErrorToastOptions): string | number {
  const { message, description, action } = options;

  // Trigger error haptic feedback on mobile devices
  triggerErrorHaptic();

  return toast.error(message, {
    description,
    duration: 5000,
    action: action
      ? {
          label: action.label,
          onClick: action.onClick,
        }
      : undefined,
  });
}

/**
 * Show an info toast for transient messages (Story 4.13 - AC7)
 *
 * Used for informational messages like "Slot held" or "Time extended".
 *
 * @param message - The message to display
 * @param description - Optional description
 * @returns The toast ID for potential dismissal
 */
export function showBookingInfoToast(message: string, description?: string): string | number {
  return toast(message, {
    description,
    duration: 4000,
  });
}

/**
 * Show a slot hold extended toast (Story 4.13 - AC7)
 *
 * @returns The toast ID for potential dismissal
 */
export function showHoldExtendedToast(): string | number {
  return toast.success('Hold extended', {
    description: 'You have more time to complete your booking.',
    duration: 3000,
  });
}

/**
 * Show a slot selected toast (Story 4.13 - AC7)
 *
 * @param time - The formatted time of the selected slot
 * @returns The toast ID for potential dismissal
 */
export function showSlotSelectedToast(time: string): string | number {
  return toast.success('Time selected', {
    description: `${time} - tap Continue to proceed.`,
    duration: 3000,
  });
}
