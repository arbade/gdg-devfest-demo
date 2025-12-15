/**
 * Tests for booking toast utilities (Story 4.9 - Task 6.1, 6.2, 6.3)
 */

import { toast } from 'sonner';
import {
  showBookingSuccessToast,
  showBookingErrorToast,
  showBookingWarningToast,
  dismissBookingToast,
  dismissAllBookingToasts,
  showValidationErrorToast,
  showBookingInfoToast,
  showHoldExtendedToast,
  showSlotSelectedToast,
} from '@/lib/booking-toast';
import * as haptics from '@/lib/haptics';

// Mock sonner
jest.mock('sonner', () => {
  const mockToast = jest.fn().mockReturnValue('toast-id-4');
  mockToast.success = jest.fn().mockReturnValue('toast-id-1');
  mockToast.error = jest.fn().mockReturnValue('toast-id-2');
  mockToast.warning = jest.fn().mockReturnValue('toast-id-3');
  mockToast.dismiss = jest.fn();
  return { toast: mockToast };
});

// Mock haptics
jest.mock('@/lib/haptics', () => ({
  triggerSuccessHaptic: jest.fn().mockReturnValue(true),
  triggerErrorHaptic: jest.fn().mockReturnValue(true),
}));

describe('booking-toast', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('showBookingSuccessToast', () => {
    const mockOptions = {
      confirmationCode: 'ABC123',
      restaurantName: 'The Olive Terrace',
      reservationId: 'res-123',
      onViewDetails: jest.fn(),
    };

    it('shows success toast with correct content (AC1)', () => {
      showBookingSuccessToast(mockOptions);

      expect(toast.success).toHaveBeenCalledWith(
        'Reservation Confirmed!',
        expect.objectContaining({
          description: 'The Olive Terrace • Code: ABC123',
          duration: 5000,
        })
      );
    });

    it('triggers haptic feedback (AC5)', () => {
      showBookingSuccessToast(mockOptions);

      expect(haptics.triggerSuccessHaptic).toHaveBeenCalled();
    });

    it('includes action button when onViewDetails provided (AC3)', () => {
      showBookingSuccessToast(mockOptions);

      expect(toast.success).toHaveBeenCalledWith(
        'Reservation Confirmed!',
        expect.objectContaining({
          action: expect.objectContaining({
            label: 'View Details',
            onClick: expect.any(Function),
          }),
        })
      );
    });

    it('action button calls onViewDetails when clicked (AC3)', () => {
      showBookingSuccessToast(mockOptions);

      // Get the action object from the toast call
      const callArgs = (toast.success as jest.Mock).mock.calls[0][1];
      callArgs.action.onClick();

      expect(mockOptions.onViewDetails).toHaveBeenCalled();
    });

    it('does not include action when onViewDetails not provided', () => {
      const optionsWithoutAction = {
        confirmationCode: 'ABC123',
        restaurantName: 'The Olive Terrace',
        reservationId: 'res-123',
      };

      showBookingSuccessToast(optionsWithoutAction);

      expect(toast.success).toHaveBeenCalledWith(
        'Reservation Confirmed!',
        expect.objectContaining({
          action: undefined,
        })
      );
    });

    it('returns toast ID for potential dismissal', () => {
      const toastId = showBookingSuccessToast(mockOptions);

      expect(toastId).toBe('toast-id-1');
    });

    it('sets unique toast ID based on reservation ID with timestamp (Issue #5 fix)', () => {
      const beforeTime = Date.now();
      showBookingSuccessToast(mockOptions);
      const afterTime = Date.now();

      const callArgs = (toast.success as jest.Mock).mock.calls[0][1];
      const toastId = callArgs.id as string;

      // Verify ID format: booking-success-{reservationId}-{timestamp}
      expect(toastId).toMatch(/^booking-success-res-123-\d+$/);

      // Verify timestamp is within expected range
      const timestamp = parseInt(toastId.split('-').pop()!, 10);
      expect(timestamp).toBeGreaterThanOrEqual(beforeTime);
      expect(timestamp).toBeLessThanOrEqual(afterTime);
    });
  });

  describe('showBookingErrorToast', () => {
    it('shows error toast with message', () => {
      showBookingErrorToast('Reservation failed');

      expect(toast.error).toHaveBeenCalledWith(
        'Reservation failed',
        expect.objectContaining({
          duration: 5000,
        })
      );
    });

    it('triggers error haptic feedback (Issue #1 fix)', () => {
      showBookingErrorToast('Reservation failed');

      expect(haptics.triggerErrorHaptic).toHaveBeenCalled();
    });

    it('includes description when provided', () => {
      showBookingErrorToast('Reservation failed', 'Please try again later');

      expect(toast.error).toHaveBeenCalledWith(
        'Reservation failed',
        expect.objectContaining({
          description: 'Please try again later',
        })
      );
    });

    it('returns toast ID', () => {
      const toastId = showBookingErrorToast('Error');

      expect(toastId).toBe('toast-id-2');
    });
  });

  describe('showBookingWarningToast', () => {
    it('shows warning toast with message', () => {
      showBookingWarningToast('Time slot unavailable');

      expect(toast.warning).toHaveBeenCalledWith(
        'Time slot unavailable',
        expect.objectContaining({
          duration: 5000,
        })
      );
    });

    it('includes description when provided', () => {
      showBookingWarningToast('Time slot unavailable', 'Select an alternative');

      expect(toast.warning).toHaveBeenCalledWith(
        'Time slot unavailable',
        expect.objectContaining({
          description: 'Select an alternative',
        })
      );
    });

    it('returns toast ID', () => {
      const toastId = showBookingWarningToast('Warning');

      expect(toastId).toBe('toast-id-3');
    });
  });

  describe('dismissBookingToast', () => {
    it('dismisses specific toast by ID', () => {
      dismissBookingToast('toast-id-1');

      expect(toast.dismiss).toHaveBeenCalledWith('toast-id-1');
    });
  });

  describe('dismissAllBookingToasts', () => {
    it('dismisses all toasts', () => {
      dismissAllBookingToasts();

      expect(toast.dismiss).toHaveBeenCalledWith();
    });
  });

  // Story 4.13 - AC7 Tests
  describe('showValidationErrorToast (Story 4.13 - AC7)', () => {
    it('shows error toast with message', () => {
      showValidationErrorToast({ message: 'Invalid email format' });

      expect(toast.error).toHaveBeenCalledWith(
        'Invalid email format',
        expect.objectContaining({
          duration: 5000,
        })
      );
    });

    it('triggers error haptic feedback', () => {
      showValidationErrorToast({ message: 'Validation error' });

      expect(haptics.triggerErrorHaptic).toHaveBeenCalled();
    });

    it('includes description when provided', () => {
      showValidationErrorToast({
        message: 'Invalid phone',
        description: 'Please enter a valid phone number',
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Invalid phone',
        expect.objectContaining({
          description: 'Please enter a valid phone number',
        })
      );
    });

    it('includes action button when provided', () => {
      const mockAction = jest.fn();
      showValidationErrorToast({
        message: 'Missing field',
        action: {
          label: 'Fix now',
          onClick: mockAction,
        },
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Missing field',
        expect.objectContaining({
          action: expect.objectContaining({
            label: 'Fix now',
            onClick: mockAction,
          }),
        })
      );
    });
  });

  describe('showBookingInfoToast (Story 4.13 - AC7)', () => {
    it('shows info toast with message', () => {
      showBookingInfoToast('Slot held successfully');

      expect(toast).toHaveBeenCalledWith(
        'Slot held successfully',
        expect.objectContaining({
          duration: 4000,
        })
      );
    });

    it('includes description when provided', () => {
      showBookingInfoToast('Hold active', 'Complete your booking within 5 minutes');

      expect(toast).toHaveBeenCalledWith(
        'Hold active',
        expect.objectContaining({
          description: 'Complete your booking within 5 minutes',
        })
      );
    });
  });

  describe('showHoldExtendedToast (Story 4.13 - AC7)', () => {
    it('shows success toast for hold extension', () => {
      showHoldExtendedToast();

      expect(toast.success).toHaveBeenCalledWith(
        'Hold extended',
        expect.objectContaining({
          description: 'You have more time to complete your booking.',
          duration: 3000,
        })
      );
    });
  });

  describe('showSlotSelectedToast (Story 4.13 - AC7)', () => {
    it('shows success toast with selected time', () => {
      showSlotSelectedToast('6:30 PM');

      expect(toast.success).toHaveBeenCalledWith(
        'Time selected',
        expect.objectContaining({
          description: '6:30 PM - tap Continue to proceed.',
          duration: 3000,
        })
      );
    });
  });
});
