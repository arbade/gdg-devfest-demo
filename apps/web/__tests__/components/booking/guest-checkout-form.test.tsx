import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GuestCheckoutForm } from '@/components/booking/guest-checkout-form';

describe('GuestCheckoutForm', () => {
  const mockOnSubmit = jest.fn();

  const validGuestInfo = {
    name: 'John Guest',
    email: 'guest@example.com',
    phone: '+1234567890',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnSubmit.mockResolvedValue(undefined);
  });

  describe('rendering', () => {
    it('should render the form title', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      expect(screen.getByText('Guest Information')).toBeInTheDocument();
    });

    it('should render all required fields', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
    });

    it('should render submit button', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      expect(
        screen.getByRole('button', { name: /continue to book/i })
      ).toBeInTheDocument();
    });

    it('should show required indicators on all fields', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      // Each label should have a red asterisk for required
      const requiredMarkers = screen.getAllByText('*');
      expect(requiredMarkers.length).toBe(3);
    });
  });

  describe('validation (AC1)', () => {
    it('should show error for empty name', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/full name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('should show error for name less than 2 characters', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/full name/i), 'J');

      await waitFor(() => {
        expect(
          screen.getByText(/name must be at least 2 characters/i)
        ).toBeInTheDocument();
      });
    });

    it('should show error for invalid email', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/email/i), 'invalid-email');

      await waitFor(() => {
        expect(
          screen.getByText(/please enter a valid email/i)
        ).toBeInTheDocument();
      });
    });

    it('should show error for invalid phone', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/phone/i), '123');

      await waitFor(() => {
        expect(
          screen.getByText(/please enter a valid phone/i)
        ).toBeInTheDocument();
      });
    });

    it('should accept valid input', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/full name/i), validGuestInfo.name);
      await user.type(screen.getByLabelText(/email/i), validGuestInfo.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestInfo.phone);

      // No error messages should be visible
      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });
  });

  describe('form submission', () => {
    it('should call onSubmit with valid data', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/full name/i), validGuestInfo.name);
      await user.type(screen.getByLabelText(/email/i), validGuestInfo.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestInfo.phone);

      await user.click(screen.getByRole('button', { name: /continue to book/i }));

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          name: validGuestInfo.name,
          email: validGuestInfo.email.toLowerCase(),
          phone: validGuestInfo.phone,
        });
      });
    });

    it('should disable submit button when form is invalid', async () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      const submitButton = screen.getByRole('button', { name: /continue to book/i });
      expect(submitButton).toBeDisabled();
    });

    it('should enable submit button when form is valid', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      await user.type(screen.getByLabelText(/full name/i), validGuestInfo.name);
      await user.type(screen.getByLabelText(/email/i), validGuestInfo.email);
      await user.type(screen.getByLabelText(/phone/i), validGuestInfo.phone);

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /continue to book/i })
        ).toBeEnabled();
      });
    });
  });

  describe('loading state', () => {
    it('should show loading text when isLoading is true', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} isLoading={true} />);

      expect(screen.getByRole('button', { name: /processing/i })).toBeInTheDocument();
    });

    it('should disable inputs when loading', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} isLoading={true} />);

      expect(screen.getByLabelText(/full name/i)).toBeDisabled();
      expect(screen.getByLabelText(/email/i)).toBeDisabled();
      expect(screen.getByLabelText(/phone/i)).toBeDisabled();
    });

    it('should disable submit button when loading', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} isLoading={true} />);

      expect(screen.getByRole('button', { name: /processing/i })).toBeDisabled();
    });
  });

  describe('error handling', () => {
    it('should display error message when provided', () => {
      render(
        <GuestCheckoutForm
          onSubmit={mockOnSubmit}
          errorMessage="Something went wrong"
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    });

    it('should show retry button when showRetry is true', () => {
      const mockRetry = jest.fn();
      render(
        <GuestCheckoutForm
          onSubmit={mockOnSubmit}
          errorMessage="Network error"
          showRetry={true}
          onRetry={mockRetry}
        />
      );

      expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('should call onRetry when retry button is clicked', async () => {
      const user = userEvent.setup();
      const mockRetry = jest.fn();
      render(
        <GuestCheckoutForm
          onSubmit={mockOnSubmit}
          errorMessage="Network error"
          showRetry={true}
          onRetry={mockRetry}
        />
      );

      await user.click(screen.getByRole('button', { name: /try again/i }));

      expect(mockRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('initial values', () => {
    it('should pre-fill form with initial values', () => {
      render(
        <GuestCheckoutForm
          onSubmit={mockOnSubmit}
          initialValues={validGuestInfo}
        />
      );

      expect(screen.getByLabelText(/full name/i)).toHaveValue(validGuestInfo.name);
      expect(screen.getByLabelText(/email/i)).toHaveValue(validGuestInfo.email);
      expect(screen.getByLabelText(/phone/i)).toHaveValue(validGuestInfo.phone);
    });
  });

  describe('accessibility (AC1)', () => {
    it('should have aria-invalid on invalid fields', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/full name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should have aria-required on all fields', () => {
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      expect(screen.getByLabelText(/full name/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-required', 'true');
      expect(screen.getByLabelText(/phone/i)).toHaveAttribute('aria-required', 'true');
    });

    it('should have proper aria-describedby for error messages', async () => {
      const user = userEvent.setup();
      render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

      const nameInput = screen.getByLabelText(/full name/i);
      await user.type(nameInput, 'a');
      await user.clear(nameInput);

      await waitFor(() => {
        expect(nameInput).toHaveAttribute('aria-describedby', 'guest-name-error');
      });
    });
  });
});
