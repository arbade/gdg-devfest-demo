import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BasicInfoStep, BasicInfoFormData } from '@/components/admin/onboarding/BasicInfoStep';

// Mock the child components
jest.mock('@/components/admin/onboarding/CuisineMultiSelect', () => ({
  CuisineMultiSelect: ({ value, onChange, error }: any) => (
    <div data-testid="cuisine-select">
      <button type="button" onClick={() => onChange(['Italian', 'Mediterranean'])}>
        Select Cuisines
      </button>
      {error && <span data-testid="cuisine-error">{error}</span>}
      <span data-testid="cuisine-value">{value?.join(',') || ''}</span>
    </div>
  ),
}));

jest.mock('@/components/admin/onboarding/PriceRangeSelector', () => ({
  PriceRangeSelector: ({ value, onChange, error }: any) => (
    <div data-testid="price-selector">
      <button type="button" onClick={() => onChange(3)}>Select Price</button>
      {error && <span data-testid="price-error">{error}</span>}
      <span data-testid="price-value">{value}</span>
    </div>
  ),
}));

jest.mock('@/components/admin/onboarding/LocationMapPreview', () => ({
  LocationMapPreview: ({ address, location, onLocationChange }: any) => (
    <div data-testid="location-preview">
      <button
        type="button"
        onClick={() => onLocationChange({ lat: 37.7749, lng: -122.4194 })}
        data-testid="set-location"
      >
        Set Location
      </button>
      {location && (
        <span data-testid="location-value">
          {location.lat},{location.lng}
        </span>
      )}
    </div>
  ),
}));

describe('BasicInfoStep', () => {
  const mockOnSubmit = jest.fn().mockResolvedValue(undefined);
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderComponent = (props: Partial<React.ComponentProps<typeof BasicInfoStep>> = {}) => {
    return render(
      <BasicInfoStep
        onSubmit={mockOnSubmit}
        onCancel={mockOnCancel}
        {...props}
      />
    );
  };

  describe('Form Rendering', () => {
    it('renders all required form fields', () => {
      renderComponent();

      expect(screen.getByLabelText(/restaurant name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
      expect(screen.getByTestId('cuisine-select')).toBeInTheDocument();
      expect(screen.getByTestId('price-selector')).toBeInTheDocument();
      expect(screen.getByLabelText(/street address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/city/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/state/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/postal code/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/country/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    });

    it('shows character count for name field', () => {
      renderComponent();
      expect(screen.getByText(/0\/100 characters/i)).toBeInTheDocument();
    });

    it('shows character count for description field', () => {
      renderComponent();
      expect(screen.getByText(/0\/2000 characters/i)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('shows validation error for empty required fields on blur', async () => {
      renderComponent();
      const user = userEvent.setup();

      const nameInput = screen.getByLabelText(/restaurant name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);
      fireEvent.blur(nameInput);

      await waitFor(() => {
        expect(screen.getByText(/restaurant name is required/i)).toBeInTheDocument();
      });
    });

    it('shows validation error for name exceeding 100 characters', async () => {
      renderComponent();
      const user = userEvent.setup();

      const longName = 'a'.repeat(101);
      const nameInput = screen.getByLabelText(/restaurant name/i);
      await user.type(nameInput, longName);

      await waitFor(() => {
        expect(screen.getByText(/name must be 100 characters or less/i)).toBeInTheDocument();
      });
    });
  });

  describe('Cancel Behavior', () => {
    it('calls onCancel when cancel button is clicked', async () => {
      renderComponent();
      const user = userEvent.setup();

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalled();
    });

    it('disables cancel button when loading', () => {
      renderComponent({ isLoading: true });
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      expect(cancelButton).toBeDisabled();
    });
  });

  describe('Loading State', () => {
    it('shows loading state when isLoading is true', () => {
      renderComponent({ isLoading: true });
      expect(screen.getByRole('button', { name: /saving/i })).toBeInTheDocument();
    });

    it('shows normal state when isLoading is false', () => {
      renderComponent({ isLoading: false });
      expect(screen.getByRole('button', { name: /save & continue/i })).toBeInTheDocument();
    });
  });

  describe('Initial Data', () => {
    it('populates form with initial data', () => {
      const initialData: Partial<BasicInfoFormData> = {
        name: 'Initial Restaurant',
        description: 'Initial description',
        cuisine: ['Italian'],
        priceRange: 3,
        address: {
          street: '456 Oak Ave',
          city: 'Los Angeles',
          state: 'CA',
          postalCode: '90001',
          country: 'US',
        },
        phone: '+13105551234',
        email: 'initial@restaurant.com',
      };

      renderComponent({ initialData });

      expect(screen.getByLabelText(/restaurant name/i)).toHaveValue('Initial Restaurant');
      expect(screen.getByLabelText(/description/i)).toHaveValue('Initial description');
      expect(screen.getByLabelText(/street address/i)).toHaveValue('456 Oak Ave');
      expect(screen.getByLabelText(/city/i)).toHaveValue('Los Angeles');
      expect(screen.getByLabelText(/phone number/i)).toHaveValue('+13105551234');
      expect(screen.getByLabelText(/email address/i)).toHaveValue('initial@restaurant.com');
    });
  });
});
