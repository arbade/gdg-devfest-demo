import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SlotSelectionModal } from '@/components/booking/SlotSelectionModal';

// Mock the fetch function
global.fetch = jest.fn();

// Mock analytics module (Story 4.14 - Integration Tests)
const mockTrackBookingStarted = jest.fn();
const mockTrackSlotSelected = jest.fn();
const mockTrackCheckoutStarted = jest.fn();
const mockTrackBookingCompleted = jest.fn();
const mockTrackAbandoned = jest.fn();
const mockSetCurrentStep = jest.fn();

jest.mock('@/hooks/useBookingAnalytics', () => ({
  useBookingAnalytics: () => ({
    sessionId: 'mock-analytics-session-id',
    trackSlotSelected: mockTrackSlotSelected,
    trackCheckoutStarted: mockTrackCheckoutStarted,
    trackBookingCompleted: mockTrackBookingCompleted,
    trackAbandoned: mockTrackAbandoned,
    setCurrentStep: mockSetCurrentStep,
  }),
}));

// Mock date-fns for consistent testing
jest.mock('date-fns', () => ({
  ...jest.requireActual('date-fns'),
  format: jest.fn((date: Date, formatStr: string) => {
    if (formatStr === 'yyyy-MM-dd') {
      return '2024-12-06';
    }
    if (formatStr === 'EEEE, MMMM d, yyyy') {
      return 'Friday, December 6, 2024';
    }
    if (formatStr === 'EEEE, MMMM d') {
      return 'Friday, December 6';
    }
    if (formatStr === 'h:mm a') {
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const hour12 = hours % 12 || 12;
      return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
    }
    if (formatStr === 'HH:mm') {
      return '18:00';
    }
    return '2024-12-06';
  }),
  addDays: jest.fn((date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }),
  isBefore: jest.fn(() => false),
  startOfDay: jest.fn((date: Date) => {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
  }),
}));

const mockAvailabilityResponse = {
  restaurantId: 'restaurant-123',
  date: '2024-12-06',
  partySize: 2,
  duration: 90,
  slots: [
    {
      startTime: '2024-12-06T18:00:00.000Z',
      endTime: '2024-12-06T20:00:00.000Z',
      availableTables: 3,
      isAvailable: true,
    },
    {
      startTime: '2024-12-06T18:30:00.000Z',
      endTime: '2024-12-06T20:30:00.000Z',
      availableTables: 2,
      isAvailable: true,
    },
    {
      startTime: '2024-12-06T19:00:00.000Z',
      endTime: '2024-12-06T21:00:00.000Z',
      availableTables: 0,
      isAvailable: false,
    },
  ],
};

const mockHoldResponse = {
  holdId: 'hold-123',
  expiresAt: new Date(Date.now() + 180000).toISOString(),
  slot: {
    startTime: '2024-12-06T18:00:00.000Z',
    endTime: '2024-12-06T20:00:00.000Z',
  },
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('SlotSelectionModal', () => {
  const defaultProps = {
    restaurantId: 'restaurant-123',
    restaurantName: 'Test Restaurant',
    isOpen: true,
    onClose: jest.fn(),
    onBookingComplete: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockReset();
    // Reset analytics mocks
    mockTrackSlotSelected.mockClear();
    mockTrackCheckoutStarted.mockClear();
    mockTrackBookingCompleted.mockClear();
    mockTrackAbandoned.mockClear();
    mockSetCurrentStep.mockClear();

    // Default mock for availability API
    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/api/v1/availability/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockAvailabilityResponse),
        });
      }
      if (url.includes('/api/v1/reservations/slots/hold')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockHoldResponse),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });
  });

  describe('rendering', () => {
    it('renders modal when isOpen is true', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText(/Book at Test Restaurant/i)).toBeInTheDocument();
      });
    });

    it('does not render when isOpen is false', () => {
      render(<SlotSelectionModal {...defaultProps} isOpen={false} />, {
        wrapper: createWrapper(),
      });

      expect(screen.queryByText(/Book at Test Restaurant/i)).not.toBeInTheDocument();
    });

    it('renders date picker button', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText('Date')).toBeInTheDocument();
      });
    });

    it('renders party size selector', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText('Guests')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
      });
    });

    it('renders Continue button', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /continue/i })
        ).toBeInTheDocument();
      });
    });
  });

  describe('party size', () => {
    it('increments party size when + is clicked', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText('2')).toBeInTheDocument();
      });

      const incrementButton = screen.getByRole('button', {
        name: /increase party size/i,
      });
      fireEvent.click(incrementButton);

      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('decrements party size when - is clicked', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      // First increment to 3
      await waitFor(() => {
        expect(screen.getByText('2')).toBeInTheDocument();
      });

      const incrementButton = screen.getByRole('button', {
        name: /increase party size/i,
      });
      fireEvent.click(incrementButton);
      expect(screen.getByText('3')).toBeInTheDocument();

      // Then decrement back to 2
      const decrementButton = screen.getByRole('button', {
        name: /decrease party size/i,
      });
      fireEvent.click(decrementButton);
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  describe('slot selection', () => {
    it('enables Continue button when a slot is selected', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      const continueButton = screen.getByRole('button', { name: /continue/i });
      expect(continueButton).toBeDisabled();

      // Click first available slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      expect(continueButton).not.toBeDisabled();
    });

    it('only allows one slot to be selected at a time', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      const slots = screen.getAllByRole('option');

      // Select first slot
      fireEvent.click(slots[0]);
      expect(slots[0]).toHaveAttribute('aria-selected', 'true');
      expect(slots[1]).toHaveAttribute('aria-selected', 'false');

      // Select second slot
      fireEvent.click(slots[1]);
      expect(slots[0]).toHaveAttribute('aria-selected', 'false');
      expect(slots[1]).toHaveAttribute('aria-selected', 'true');
    });
  });

  describe('proceed to guest details', () => {
    it('creates slot hold and transitions to guest details step', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      // Click continue
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await waitFor(() => {
        expect(screen.getByText('Your Details')).toBeInTheDocument();
      });

      // Verify hold API was called
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/reservations/slots/hold'),
        expect.objectContaining({
          method: 'POST',
        })
      );
    });
  });

  describe('error handling', () => {
    it('shows error message when slot hold fails with 409 conflict', async () => {
      (global.fetch as jest.Mock).mockImplementation((url: string) => {
        if (url.includes('/api/v1/availability/')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockAvailabilityResponse),
          });
        }
        if (url.includes('/api/v1/reservations/slots/hold')) {
          return Promise.resolve({
            ok: false,
            status: 409,
            json: () =>
              Promise.resolve({
                code: 'SLOT_NOT_AVAILABLE',
                message: 'Slot is no longer available',
              }),
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      // Click continue
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await waitFor(() => {
        expect(
          screen.getByText(/This time was just taken/i)
        ).toBeInTheDocument();
      });
    });
  });

  describe('modal behavior', () => {
    it('calls onClose when closed', async () => {
      const onClose = jest.fn();
      render(<SlotSelectionModal {...defaultProps} onClose={onClose} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText(/Book at Test Restaurant/i)).toBeInTheDocument();
      });

      // The close button has sr-only text "Close" - there might be multiple, get all and click first
      const closeButtons = screen.getAllByRole('button', { name: /close/i });
      fireEvent.click(closeButtons[0]);

      expect(onClose).toHaveBeenCalled();
    });
  });

  // Story 4.14 - Analytics Integration Tests (Task 4.7)
  describe('analytics tracking', () => {
    it('tracks slot_selected when user selects a time slot (AC2)', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      // Verify analytics was called with slot selection data
      expect(mockTrackSlotSelected).toHaveBeenCalledWith(
        '2024-12-06T18:00:00.000Z', // slot time
        '2024-12-06', // date
        2 // party size
      );
    });

    it('tracks checkout_started when user proceeds to guest details (AC3)', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      // Click continue
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      await waitFor(() => {
        expect(screen.getByText('Your Details')).toBeInTheDocument();
      });

      // Verify checkout_started was tracked with hold ID
      expect(mockTrackCheckoutStarted).toHaveBeenCalledWith(
        '2024-12-06T18:00:00.000Z', // slot time
        2, // party size
        'hold-123' // hold ID from mock response
      );
    });

    it('updates analytics step when transitioning to guest details (AC3)', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot and proceed
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);
      fireEvent.click(screen.getByRole('button', { name: /continue/i }));

      await waitFor(() => {
        expect(screen.getByText('Your Details')).toBeInTheDocument();
      });

      // Verify step tracking was called
      expect(mockSetCurrentStep).toHaveBeenCalledWith('guest_details');
    });

    it('tracks with correct party size after increment', async () => {
      render(<SlotSelectionModal {...defaultProps} />, {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(screen.getByText('2')).toBeInTheDocument();
      });

      // Increment party size
      const incrementButton = screen.getByRole('button', {
        name: /increase party size/i,
      });
      fireEvent.click(incrementButton);
      fireEvent.click(incrementButton);

      // Wait for slots to reload with new party size
      await waitFor(() => {
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      });

      // Select a slot
      const slots = screen.getAllByRole('option');
      fireEvent.click(slots[0]);

      // Verify analytics was called with updated party size
      expect(mockTrackSlotSelected).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        4 // Updated party size
      );
    });
  });
});
