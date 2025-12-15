import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GuestDetailsForm } from '@/components/booking/GuestDetailsForm';

// Mock the auth context
const mockUseAuthOptional = jest.fn();

jest.mock('@/lib/auth/auth-context', () => ({
  useAuthOptional: () => mockUseAuthOptional(),
}));

describe('GuestDetailsForm (Story 4.7)', () => {
  const mockOnSubmit = jest.fn();
  const mockOnBack = jest.fn();

  const validGuestDetails = {
    name: 'John Guest',
    email: 'guest@example.com',
    phone: '+1234567890',
    specialRequests: 'Window table please',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuthOptional.mockReturnValue(null);
  });

  describe('rendering (AC1)', () => {
    it('should render all required fields', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/^name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
    });

    it('should render special requests field (optional)', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/additional requests/i)).toBeInTheDocument();
      expect(screen.getByText('(optional)')).toBeInTheDocument();
    });

    it('should show required indicators on required fields', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      // 3 required markers (name, email, phone - not special requests)
      const requiredMarkers = screen.getAllByText('*');
      expect(requiredMarkers.length).toBe(3);
    });

    it('should render submit button', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument();
    });

    it('should render back button when onBack is provided', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} onBack={mockOnBack} />);

      expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
    });

    it('should not render back button when onBack is not provided', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
    });

    it('should display character counter for special requests', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByText('0/500')).toBeInTheDocument();
    });
  });

  describe('validation (AC3, AC4)', () => {
    it('should show error for empty name', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/^name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('should show error for name less than 2 characters', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/^name/i), 'J');

      await waitFor(() => {
        expect(screen.getByText(/2 characters/i)).toBeInTheDocument();
      });
    });

    it('should show error for invalid email', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/email/i), 'invalid-email');

      await waitFor(() => {
        expect(screen.getByText(/valid email/i)).toBeInTheDocument();
      });
    });

    it('should show error for invalid phone', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/phone/i), '123');

      await waitFor(() => {
        expect(screen.getByText(/valid phone/i)).toBeInTheDocument();
      });
    });

    it('should show error for special requests exceeding 500 characters', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const longText = 'A'.repeat(501);
      await user.type(screen.getByLabelText(/additional requests/i), longText);

      await waitFor(() => {
        expect(screen.getByText(/500 characters/i)).toBeInTheDocument();
      });
    });

    it('should update character counter as user types', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const textarea = screen.getByLabelText(/additional requests/i);
      await user.type(textarea, 'Hello');

      await waitFor(() => {
        expect(screen.getByText('5/500')).toBeInTheDocument();
      });
    });

    it('should highlight character counter in red when over limit', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const longText = 'A'.repeat(501);
      await user.type(screen.getByLabelText(/additional requests/i), longText);

      await waitFor(() => {
        const counter = screen.getByText(/501\/500/);
        expect(counter).toHaveClass('text-red-500');
      });
    });

    it('should accept valid input without errors', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/^name/i), validGuestDetails.name);
      await user.type(screen.getByLabelText(/email/i), validGuestDetails.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestDetails.phone);
      await user.type(
        screen.getByLabelText(/additional requests/i),
        validGuestDetails.specialRequests!
      );

      // Wait for validation to complete
      await waitFor(() => {
        // Should not have any error alerts
        const alerts = screen.queryAllByRole('alert');
        expect(alerts.length).toBe(0);
      });
    });
  });

  describe('pre-fill for logged-in users (AC2)', () => {
    it('should pre-fill form with user data when authenticated', () => {
      mockUseAuthOptional.mockReturnValue({
        isAuthenticated: true,
        user: {
          id: 'user-123',
          name: 'Authenticated User',
          email: 'auth@example.com',
        },
      });

      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/^name/i)).toHaveValue('Authenticated User');
      expect(screen.getByLabelText(/email/i)).toHaveValue('auth@example.com');
    });

    it('should not pre-fill when not authenticated', () => {
      mockUseAuthOptional.mockReturnValue({
        isAuthenticated: false,
        user: null,
      });

      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/^name/i)).toHaveValue('');
      expect(screen.getByLabelText(/email/i)).toHaveValue('');
    });

    it('should allow editing pre-filled values', async () => {
      const user = userEvent.setup();
      mockUseAuthOptional.mockReturnValue({
        isAuthenticated: true,
        user: {
          id: 'user-123',
          name: 'Authenticated User',
          email: 'auth@example.com',
        },
      });

      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/^name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'New Name');

      expect(nameInput).toHaveValue('New Name');
    });

    it('should preserve default values over auth when provided', () => {
      mockUseAuthOptional.mockReturnValue({
        isAuthenticated: true,
        user: {
          id: 'user-123',
          name: 'Auth Name',
          email: 'auth@example.com',
        },
      });

      render(
        <GuestDetailsForm
          onSubmit={mockOnSubmit}
          defaultValues={{
            name: 'Default Name',
            email: 'default@example.com',
          }}
        />
      );

      // DefaultValues should be used since they're explicitly provided
      expect(screen.getByLabelText(/^name/i)).toHaveValue('Default Name');
      expect(screen.getByLabelText(/email/i)).toHaveValue('default@example.com');
    });
  });

  describe('form submission (AC5)', () => {
    it('should call onSubmit with valid data', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/^name/i), validGuestDetails.name);
      await user.type(screen.getByLabelText(/email/i), validGuestDetails.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestDetails.phone);
      await user.type(
        screen.getByLabelText(/additional requests/i),
        validGuestDetails.specialRequests!
      );

      await user.click(screen.getByRole('button', { name: /continue/i }));

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          name: validGuestDetails.name,
          email: validGuestDetails.email.toLowerCase(),
          phone: validGuestDetails.phone,
          specialRequests: validGuestDetails.specialRequests,
          commonRequests: {},
        });
      });
    });

    it('should call onSubmit without special requests when not provided', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/^name/i), validGuestDetails.name);
      await user.type(screen.getByLabelText(/email/i), validGuestDetails.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestDetails.phone);

      await user.click(screen.getByRole('button', { name: /continue/i }));

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          name: validGuestDetails.name,
          email: validGuestDetails.email.toLowerCase(),
          phone: validGuestDetails.phone,
          specialRequests: undefined,
          commonRequests: {},
        });
      });
    });

    it('should disable submit button when form is invalid', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled();
    });

    it('should enable submit button when form is valid', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/^name/i), validGuestDetails.name);
      await user.type(screen.getByLabelText(/email/i), validGuestDetails.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestDetails.phone);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /continue/i })).toBeEnabled();
      });
    });
  });

  describe('back button functionality', () => {
    it('should call onBack when back button is clicked', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} onBack={mockOnBack} />);

      await user.click(screen.getByRole('button', { name: /back/i }));

      expect(mockOnBack).toHaveBeenCalledTimes(1);
    });

    it('should not submit form when back button is clicked', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} onBack={mockOnBack} />);

      await user.click(screen.getByRole('button', { name: /back/i }));

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  describe('loading state', () => {
    it('should show loading text when isLoading is true', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} isLoading={true} />);

      expect(screen.getByRole('button', { name: /processing/i })).toBeInTheDocument();
    });

    it('should disable all inputs when loading', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} isLoading={true} />);

      expect(screen.getByLabelText(/^name/i)).toBeDisabled();
      expect(screen.getByLabelText(/email/i)).toBeDisabled();
      expect(screen.getByLabelText(/phone/i)).toBeDisabled();
      expect(screen.getByLabelText(/additional requests/i)).toBeDisabled();
    });

    it('should disable submit and back buttons when loading', () => {
      render(
        <GuestDetailsForm onSubmit={mockOnSubmit} onBack={mockOnBack} isLoading={true} />
      );

      expect(screen.getByRole('button', { name: /processing/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /back/i })).toBeDisabled();
    });
  });

  describe('default values (preserving data on navigation)', () => {
    it('should pre-fill form with default values', () => {
      render(
        <GuestDetailsForm onSubmit={mockOnSubmit} defaultValues={validGuestDetails} />
      );

      expect(screen.getByLabelText(/^name/i)).toHaveValue(validGuestDetails.name);
      expect(screen.getByLabelText(/email/i)).toHaveValue(validGuestDetails.email);
      expect(screen.getByLabelText(/phone/i)).toHaveValue(validGuestDetails.phone);
      expect(screen.getByLabelText(/additional requests/i)).toHaveValue(
        validGuestDetails.specialRequests
      );
    });

    it('should show correct character count for pre-filled special requests', () => {
      render(
        <GuestDetailsForm onSubmit={mockOnSubmit} defaultValues={validGuestDetails} />
      );

      // "Window table please" is 19 characters
      expect(screen.getByText('19/500')).toBeInTheDocument();
    });
  });

  describe('accessibility', () => {
    it('should have aria-invalid on invalid fields', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/^name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should have aria-required on required fields', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/^name/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/phone/i)).toHaveAttribute('aria-required', 'true');
    });

    it('should have aria-describedby for error messages', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/^name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(nameInput).toHaveAttribute(
          'aria-describedby',
          'guest-details-name-error'
        );
      });
    });

    it('should have aria-live on character counter', () => {
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const counter = screen.getByText('0/500');
      expect(counter).toHaveAttribute('aria-live', 'polite');
    });
  });

  describe('error styling', () => {
    it('should add error styling to invalid fields', async () => {
      const user = userEvent.setup();
      render(<GuestDetailsForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/^name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(nameInput).toHaveClass('border-red-500');
      });
    });
  });
});
