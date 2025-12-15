import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LocationIndicator } from '@/components/discovery/LocationIndicator';

// Mock useGeolocation hook
const mockRequestLocation = jest.fn();
jest.mock('@/hooks', () => ({
  useGeolocation: () => ({
    coordinates: null,
    isLoading: false,
    error: null,
    requestLocation: mockRequestLocation,
  }),
}));

describe('LocationIndicator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders location button', () => {
      render(<LocationIndicator />);

      expect(
        screen.getByRole('button', { name: /location/i })
      ).toBeInTheDocument();
    });

    it('shows "Set Location" when no location is set', () => {
      render(<LocationIndicator />);

      expect(screen.getByText('Set Location')).toBeInTheDocument();
    });

    it('shows location name when location is set', () => {
      render(
        <LocationIndicator
          location={{
            coordinates: { lat: 37.7749, lng: -122.4194 },
            displayName: 'San Francisco',
            isCurrentLocation: false,
          }}
        />
      );

      expect(screen.getByText('San Francisco')).toBeInTheDocument();
    });

    it('shows "Current Location" for geolocation', () => {
      render(
        <LocationIndicator
          location={{
            coordinates: { lat: 37.7749, lng: -122.4194 },
            displayName: 'Current Location',
            isCurrentLocation: true,
          }}
        />
      );

      expect(screen.getByText('Current Location')).toBeInTheDocument();
    });

    it('has MapPin icon', () => {
      render(<LocationIndicator />);

      const button = screen.getByRole('button', { name: /location/i });
      expect(button.querySelector('svg')).toBeInTheDocument();
    });
  });

  describe('Popover Interaction', () => {
    it('opens popover when clicked', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        expect(screen.getByText('Choose location')).toBeInTheDocument();
      });
    });

    it('shows "Use current location" option', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /use current location/i })
        ).toBeInTheDocument();
      });
    });

    it('shows "Enter location manually" option', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /enter location manually/i })
        ).toBeInTheDocument();
      });
    });

    it('calls requestLocation when "Use current location" clicked', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(
          screen.getByRole('button', { name: /use current location/i })
        );
      });

      expect(mockRequestLocation).toHaveBeenCalled();
    });
  });

  describe('Manual Location Input', () => {
    it('shows input field when "Enter location manually" clicked', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(
          screen.getByRole('button', { name: /enter location manually/i })
        );
      });

      expect(
        screen.getByPlaceholderText(/enter city or address/i)
      ).toBeInTheDocument();
    });

    it('calls onLocationChange when manual location submitted', async () => {
      const onLocationChange = jest.fn();
      render(<LocationIndicator onLocationChange={onLocationChange} />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(
          screen.getByRole('button', { name: /enter location manually/i })
        );
      });

      const input = screen.getByPlaceholderText(/enter city or address/i);
      fireEvent.change(input, { target: { value: 'New York' } });

      // Get the submit button specifically (not the trigger)
      const submitButtons = screen.getAllByRole('button', { name: /set location/i });
      // The submit button is the one inside the popover (second one)
      fireEvent.click(submitButtons[submitButtons.length - 1]);

      expect(onLocationChange).toHaveBeenCalledWith({
        coordinates: null,
        displayName: 'New York',
        isCurrentLocation: false,
      });
    });

    it('submits on Enter key', async () => {
      const onLocationChange = jest.fn();
      render(<LocationIndicator onLocationChange={onLocationChange} />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(
          screen.getByRole('button', { name: /enter location manually/i })
        );
      });

      const input = screen.getByPlaceholderText(/enter city or address/i);
      fireEvent.change(input, { target: { value: 'Boston' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onLocationChange).toHaveBeenCalledWith({
        coordinates: null,
        displayName: 'Boston',
        isCurrentLocation: false,
      });
    });

    it('cancel button hides manual input', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(
          screen.getByRole('button', { name: /enter location manually/i })
        );
      });

      expect(
        screen.getByPlaceholderText(/enter city or address/i)
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

      expect(
        screen.queryByPlaceholderText(/enter city or address/i)
      ).not.toBeInTheDocument();
    });
  });

  describe('Clear Location', () => {
    it('shows clear button when location is set', async () => {
      render(
        <LocationIndicator
          location={{
            coordinates: { lat: 37.7749, lng: -122.4194 },
            displayName: 'San Francisco',
            isCurrentLocation: false,
          }}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /clear location/i })
        ).toBeInTheDocument();
      });
    });

    it('calls onLocationChange with empty when cleared', async () => {
      const onLocationChange = jest.fn();
      render(
        <LocationIndicator
          location={{
            coordinates: { lat: 37.7749, lng: -122.4194 },
            displayName: 'San Francisco',
            isCurrentLocation: false,
          }}
          onLocationChange={onLocationChange}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        fireEvent.click(screen.getByRole('button', { name: /clear location/i }));
      });

      expect(onLocationChange).toHaveBeenCalledWith({
        coordinates: null,
        displayName: '',
        isCurrentLocation: false,
      });
    });

    it('does not show clear button when no location set', async () => {
      render(<LocationIndicator />);

      fireEvent.click(screen.getByRole('button', { name: /location/i }));

      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: /clear location/i })
        ).not.toBeInTheDocument();
      });
    });
  });

  describe('Disabled State', () => {
    it('disables button when disabled prop is true', () => {
      render(<LocationIndicator disabled />);

      expect(screen.getByRole('button', { name: /location/i })).toBeDisabled();
    });
  });

  describe('Styling', () => {
    it('applies active styling when location is set', () => {
      render(
        <LocationIndicator
          location={{
            coordinates: null,
            displayName: 'Test Location',
            isCurrentLocation: false,
          }}
        />
      );

      const button = screen.getByRole('button', { name: /location/i });
      expect(button).toHaveClass('border-solid');
    });

    it('applies custom className', () => {
      render(<LocationIndicator className="custom-class" />);

      const button = screen.getByRole('button', { name: /location/i });
      expect(button).toHaveClass('custom-class');
    });
  });

  describe('Accessibility', () => {
    it('has proper aria-label', () => {
      render(<LocationIndicator />);

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute(
        'aria-label',
        'Location: Set Location. Click to change.'
      );
    });

    it('updates aria-label when location set', () => {
      render(
        <LocationIndicator
          location={{
            coordinates: null,
            displayName: 'San Francisco',
            isCurrentLocation: false,
          }}
        />
      );

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute(
        'aria-label',
        'Location: San Francisco. Click to change.'
      );
    });
  });
});
