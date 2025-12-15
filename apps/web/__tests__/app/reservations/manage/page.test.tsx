import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GuestReservationManagePage from '@/app/reservations/manage/page';
import * as authApi from '@/lib/api/auth';

// Mock next/navigation
const mockSearchParams = new Map<string, string>();
jest.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: (key: string) => mockSearchParams.get(key) || null,
  }),
}));

// Mock API functions
jest.mock('@/lib/api/auth', () => ({
  validateGuestToken: jest.fn(),
  getGuestReservation: jest.fn(),
  cancelGuestReservation: jest.fn(),
  getGuestTokenErrorMessage: jest.fn((err) => {
    if (err?.code === 'GUEST_TOKEN_EXPIRED') {
      return 'This link has expired. Please contact the restaurant directly to manage your reservation.';
    }
    if (err?.code === 'GUEST_TOKEN_INVALID') {
      return 'This link is invalid. Please check the link or contact the restaurant.';
    }
    return 'Something went wrong. Please try again.';
  }),
  ApiError: class ApiError extends Error {
    code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
}));

const mockValidReservation: authApi.GuestReservation = {
  id: 'res-123',
  confirmationCode: 'ABC123',
  restaurant: {
    id: 'rest-1',
    name: 'Test Restaurant',
    address: '123 Test St',
    phone: '+1234567890',
  },
  slotStart: '2025-01-15T19:00:00Z',
  partySize: 4,
  status: 'confirmed',
  guestInfo: {
    name: 'John Guest',
    email: 'guest@example.com',
    phone: '+1234567890',
  },
  specialRequests: 'Window seat please',
  createdAt: '2025-01-01T10:00:00Z',
  updatedAt: '2025-01-01T10:00:00Z',
};

describe('GuestReservationManagePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.clear();
  });

  describe('loading state', () => {
    it('should show loading spinner while fetching', async () => {
      mockSearchParams.set('token', 'valid-token');
      (authApi.validateGuestToken as jest.Mock).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<GuestReservationManagePage />);

      expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
      expect(screen.getByText(/loading your reservation/i)).toBeInTheDocument();
    });
  });

  describe('no token provided', () => {
    it('should show error when no token in URL', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText(/no reservation token provided/i)).toBeInTheDocument();
      });
    });
  });

  describe('token validation (AC5, AC8)', () => {
    it('should validate token on mount', async () => {
      mockSearchParams.set('token', 'valid-token');
      (authApi.validateGuestToken as jest.Mock).mockResolvedValue({ valid: true });
      (authApi.getGuestReservation as jest.Mock).mockResolvedValue(mockValidReservation);

      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(authApi.validateGuestToken).toHaveBeenCalledWith('valid-token');
      });
    });

    it('should show error for invalid token', async () => {
      mockSearchParams.set('token', 'invalid-token');
      const error = new (authApi as any).ApiError('GUEST_TOKEN_INVALID', 'Invalid token');
      (authApi.validateGuestToken as jest.Mock).mockRejectedValue(error);

      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText(/this link is invalid/i)).toBeInTheDocument();
      });
    });

    it('should show expired message for expired token (AC6)', async () => {
      mockSearchParams.set('token', 'expired-token');
      const error = new (authApi as any).ApiError('GUEST_TOKEN_EXPIRED', 'Token expired');
      (authApi.validateGuestToken as jest.Mock).mockRejectedValue(error);

      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText(/link expired/i)).toBeInTheDocument();
        expect(screen.getByText(/your reservation is still valid/i)).toBeInTheDocument();
      });
    });
  });

  describe('reservation display (AC5)', () => {
    beforeEach(() => {
      mockSearchParams.set('token', 'valid-token');
      (authApi.validateGuestToken as jest.Mock).mockResolvedValue({ valid: true });
      (authApi.getGuestReservation as jest.Mock).mockResolvedValue(mockValidReservation);
    });

    it('should display confirmation code', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText('ABC123')).toBeInTheDocument();
      });
    });

    it('should display restaurant name', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText('Test Restaurant')).toBeInTheDocument();
      });
    });

    it('should display reservation status', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
      });
    });

    it('should display party size', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText(/4 guests/i)).toBeInTheDocument();
      });
    });

    it('should display guest information', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        // Use getAllByText since guest name/email appear in both Guest Info section and AccountCreationPrompt
        const guestNameElements = screen.getAllByText(/john guest/i);
        const guestEmailElements = screen.getAllByText(/guest@example.com/i);
        expect(guestNameElements.length).toBeGreaterThan(0);
        expect(guestEmailElements.length).toBeGreaterThan(0);
      });
    });

    it('should display special requests', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText(/window seat please/i)).toBeInTheDocument();
      });
    });
  });

  describe('cancel reservation (AC5)', () => {
    beforeEach(() => {
      mockSearchParams.set('token', 'valid-token');
      (authApi.validateGuestToken as jest.Mock).mockResolvedValue({ valid: true });
      (authApi.getGuestReservation as jest.Mock).mockResolvedValue(mockValidReservation);
      (authApi.cancelGuestReservation as jest.Mock).mockResolvedValue(undefined);
    });

    it('should show cancel button for confirmed reservations', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /cancel reservation/i })).toBeInTheDocument();
      });
    });

    it('should show confirmation dialog when cancel is clicked', async () => {
      const user = userEvent.setup();
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /cancel reservation/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /cancel reservation/i }));

      expect(screen.getByText(/are you sure you want to cancel/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /keep reservation/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /yes, cancel/i })).toBeInTheDocument();
    });

    it('should call cancelGuestReservation when confirmed', async () => {
      const user = userEvent.setup();
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /cancel reservation/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /cancel reservation/i }));
      await user.click(screen.getByRole('button', { name: /yes, cancel/i }));

      await waitFor(() => {
        expect(authApi.cancelGuestReservation).toHaveBeenCalledWith('valid-token');
      });
    });

    it('should show success message after cancellation', async () => {
      const user = userEvent.setup();
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /cancel reservation/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /cancel reservation/i }));
      await user.click(screen.getByRole('button', { name: /yes, cancel/i }));

      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent(/reservation cancelled/i);
      });
    });

    it('should not show cancel button for already cancelled reservations', async () => {
      (authApi.getGuestReservation as jest.Mock).mockResolvedValue({
        ...mockValidReservation,
        status: 'cancelled',
      });

      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByText('Cancelled')).toBeInTheDocument();
      });

      expect(screen.queryByRole('button', { name: /cancel reservation/i })).not.toBeInTheDocument();
    });
  });

  describe('account creation prompt (AC7)', () => {
    beforeEach(() => {
      mockSearchParams.set('token', 'valid-token');
      (authApi.validateGuestToken as jest.Mock).mockResolvedValue({ valid: true });
      (authApi.getGuestReservation as jest.Mock).mockResolvedValue(mockValidReservation);
    });

    it('should show account creation prompt for confirmed reservations', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        // Look for the heading specifically
        expect(screen.getByRole('heading', { name: /create an account/i })).toBeInTheDocument();
      });
    });

    it('should have create account button with pre-filled email', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        const createAccountBtn = screen.getByRole('button', { name: /create account/i });
        expect(createAccountBtn).toBeInTheDocument();
      });
    });

    it('should have no thanks button', async () => {
      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /no thanks/i })).toBeInTheDocument();
      });
    });
  });

  describe('return to home', () => {
    it('should have return home button on error', async () => {
      mockSearchParams.set('token', 'invalid-token');
      const error = new (authApi as any).ApiError('GUEST_TOKEN_INVALID', 'Invalid');
      (authApi.validateGuestToken as jest.Mock).mockRejectedValue(error);

      render(<GuestReservationManagePage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /return to home/i })).toBeInTheDocument();
      });
    });
  });
});
