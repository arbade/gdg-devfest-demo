import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegistrationForm } from '@/components/auth/registration-form';
import { registerUser, NetworkError, ApiError } from '@/lib/api/auth';

// Mock the API module
jest.mock('@/lib/api/auth', () => ({
  registerUser: jest.fn(),
  getErrorMessage: jest.requireActual('@/lib/api/auth').getErrorMessage,
  NetworkError: jest.requireActual('@/lib/api/auth').NetworkError,
  ApiError: jest.requireActual('@/lib/api/auth').ApiError,
}));

// Mock zxcvbn for password strength meter
jest.mock('zxcvbn', () => ({
  __esModule: true,
  default: (password: string) => {
    if (!password) return { score: 0 };
    if (password.length < 6) return { score: 0 };
    if (password.length < 8) return { score: 1 };
    if (password.length < 10) return { score: 2 };
    if (password.length < 12) return { score: 3 };
    return { score: 4 };
  },
}));

const mockRegisterUser = registerUser as jest.MockedFunction<typeof registerUser>;

describe('RegistrationForm', () => {
  const mockOnSuccess = jest.fn();
  const mockOnLoginClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Helper to get password input (avoids matching "Show password" button)
  const getPasswordInput = () => screen.getByPlaceholderText(/strong password/i);
  const getNameInput = () => screen.getByLabelText(/^name$/i);
  const getEmailInput = () => screen.getByLabelText(/^email$/i);

  describe('rendering', () => {
    it('should render all form fields', () => {
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      expect(getNameInput()).toBeInTheDocument();
      expect(getEmailInput()).toBeInTheDocument();
      expect(getPasswordInput()).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    });

    it('should have submit button disabled initially', () => {
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      expect(submitButton).toBeDisabled();
    });

    it('should show login link when onLoginClick is provided', () => {
      render(<RegistrationForm onSuccess={mockOnSuccess} onLoginClick={mockOnLoginClick} />);

      expect(screen.getByText(/already have an account/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('should show error for invalid email', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'invalid-email');
      await user.tab(); // Trigger blur

      await waitFor(() => {
        expect(screen.getByText(/valid email/i)).toBeInTheDocument();
      });
    });

    it('should show error for short name', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'J');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
      });
    });

    it('should show password strength meter when typing password', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getPasswordInput(), 'Test');

      await waitFor(() => {
        expect(screen.getByText(/password strength/i)).toBeInTheDocument();
      });
    });

    it('should enable submit button when all fields are valid', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /create account/i });
        expect(submitButton).not.toBeDisabled();
      });
    });
  });

  describe('password visibility toggle', () => {
    it('should toggle password visibility', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      const passwordInput = getPasswordInput();
      expect(passwordInput).toHaveAttribute('type', 'password');

      const toggleButton = screen.getByRole('button', { name: /show password/i });
      await user.click(toggleButton);

      expect(passwordInput).toHaveAttribute('type', 'text');

      await user.click(screen.getByRole('button', { name: /hide password/i }));
      expect(passwordInput).toHaveAttribute('type', 'password');
    });
  });

  describe('form submission', () => {
    it('should call registerUser on valid form submit', async () => {
      const user = userEvent.setup();
      mockRegisterUser.mockResolvedValueOnce({
        user: { id: '123', email: 'john@example.com', name: 'John Doe' },
        message: 'Success',
      });

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(mockRegisterUser).toHaveBeenCalledWith({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'Password123',
        });
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      // Create a promise that we can control
      let resolveRegister!: (value: { user: { id: string; email: string; name: string }; message: string }) => void;
      mockRegisterUser.mockImplementationOnce(() => new Promise((resolve) => {
        resolveRegister = resolve;
      }));

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/creating account/i)).toBeInTheDocument();
      });

      // Resolve the promise and wait for state update to complete
      resolveRegister({ user: { id: '123', email: 'john@example.com', name: 'John Doe' }, message: 'Success' });
      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });
  });

  describe('error handling', () => {
    it('should display API error message', async () => {
      const user = userEvent.setup();
      mockRegisterUser.mockRejectedValueOnce(
        new ApiError('VALIDATION_ERROR', 'Invalid email format')
      );

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Invalid email format');
      });
    });

    it('should show login link for EMAIL_EXISTS error', async () => {
      const user = userEvent.setup();
      mockRegisterUser.mockRejectedValueOnce(
        new ApiError('EMAIL_EXISTS', 'Email already exists')
      );

      render(<RegistrationForm onSuccess={mockOnSuccess} onLoginClick={mockOnLoginClick} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/already exists/i);
        expect(screen.getByRole('button', { name: /log in instead/i })).toBeInTheDocument();
      });
    });

    it('should show retry button for network errors (AC6)', async () => {
      const user = userEvent.setup();
      mockRegisterUser.mockRejectedValueOnce(new NetworkError());

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/internet connection/i);
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });
    });

    it('should retry submission when retry button is clicked', async () => {
      const user = userEvent.setup();
      mockRegisterUser
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce({
          user: { id: '123', email: 'john@example.com', name: 'John Doe' },
          message: 'Success',
        });

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(mockRegisterUser).toHaveBeenCalledTimes(2);
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });
  });

  describe('accessibility', () => {
    it('should have proper aria-invalid on fields with errors', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      const emailInput = getEmailInput();
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should have aria-describedby linking to error messages', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      const emailInput = getEmailInput();
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(emailInput).toHaveAttribute('aria-describedby', 'email-error');
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });
    });

    it('should have error alert with role="alert"', async () => {
      const user = userEvent.setup();
      mockRegisterUser.mockRejectedValueOnce(
        new ApiError('VALIDATION_ERROR', 'Test error')
      );

      render(<RegistrationForm onSuccess={mockOnSuccess} />);

      await user.type(getNameInput(), 'John Doe');
      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /create account/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        const alerts = screen.getAllByRole('alert');
        expect(alerts.length).toBeGreaterThan(0);
      });
    });
  });

  describe('login click handler', () => {
    it('should call onLoginClick when login button is clicked', async () => {
      const user = userEvent.setup();
      render(<RegistrationForm onSuccess={mockOnSuccess} onLoginClick={mockOnLoginClick} />);

      const loginButton = screen.getByRole('button', { name: /log in$/i });
      await user.click(loginButton);

      expect(mockOnLoginClick).toHaveBeenCalled();
    });
  });
});
