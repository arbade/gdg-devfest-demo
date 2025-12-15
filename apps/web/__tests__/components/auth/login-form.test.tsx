import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '@/components/auth/login-form';
import { loginUser, NetworkError, ApiError } from '@/lib/api/auth';

// Mock the API module
jest.mock('@/lib/api/auth', () => ({
  loginUser: jest.fn(),
  getErrorMessage: jest.requireActual('@/lib/api/auth').getErrorMessage,
  NetworkError: jest.requireActual('@/lib/api/auth').NetworkError,
  ApiError: jest.requireActual('@/lib/api/auth').ApiError,
}));

const mockLoginUser = loginUser as jest.MockedFunction<typeof loginUser>;

describe('LoginForm', () => {
  const mockOnSuccess = jest.fn();
  const mockOnForgotPassword = jest.fn();
  const mockOnSwitchToRegister = jest.fn();

  // Helper functions for getting form elements
  const getEmailInput = () => screen.getByLabelText(/^email$/i);
  const getPasswordInput = () => screen.getByPlaceholderText(/enter your password/i);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render email field', () => {
      render(<LoginForm onSuccess={mockOnSuccess} />);

      expect(getEmailInput()).toBeInTheDocument();
    });

    it('should render password field', () => {
      render(<LoginForm onSuccess={mockOnSuccess} />);

      expect(getPasswordInput()).toBeInTheDocument();
    });

    it('should render submit button', () => {
      render(<LoginForm onSuccess={mockOnSuccess} />);

      expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
    });

    it('should have submit button disabled initially', () => {
      render(<LoginForm onSuccess={mockOnSuccess} />);

      const submitButton = screen.getByRole('button', { name: /log in/i });
      expect(submitButton).toBeDisabled();
    });

    it('should show forgot password link when onForgotPassword is provided', () => {
      render(
        <LoginForm onSuccess={mockOnSuccess} onForgotPassword={mockOnForgotPassword} />
      );

      expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
    });

    it('should show sign up link when onSwitchToRegister is provided', () => {
      render(
        <LoginForm onSuccess={mockOnSuccess} onSwitchToRegister={mockOnSwitchToRegister} />
      );

      expect(screen.getByText(/don't have an account/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign up/i })).toBeInTheDocument();
    });
  });

  describe('form validation', () => {
    it('should show error for invalid email', async () => {
      const user = userEvent.setup();
      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/valid email/i)).toBeInTheDocument();
      });
    });

    it('should show error for empty password', async () => {
      const user = userEvent.setup();
      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.click(getPasswordInput());
      // Type and clear to trigger dirty state
      await user.type(getPasswordInput(), 'a');
      await user.clear(getPasswordInput());
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });
    });

    it('should enable submit button when all fields are valid', async () => {
      const user = userEvent.setup();
      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'password123');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /log in/i });
        expect(submitButton).not.toBeDisabled();
      });
    });
  });

  describe('password visibility toggle', () => {
    it('should toggle password visibility', async () => {
      const user = userEvent.setup();
      render(<LoginForm onSuccess={mockOnSuccess} />);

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
    it('should call loginUser with correct data on submit', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockResolvedValueOnce({ accessToken: 'test-token' });

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(mockLoginUser).toHaveBeenCalledWith({
          email: 'john@example.com',
          password: 'Password123',
        });
      });
    });

    it('should call onSuccess with access token after successful login', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockResolvedValueOnce({ accessToken: 'my-access-token' });

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith('my-access-token');
      });
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      let resolveLogin!: (value: { accessToken: string }) => void;
      mockLoginUser.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveLogin = resolve;
          })
      );

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(screen.getByText(/logging in/i)).toBeInTheDocument();
      });

      // Cleanup - resolve and wait for state update to complete
      resolveLogin({ accessToken: 'test' });
      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith('test');
      });
    });
  });

  describe('error handling', () => {
    it('should display error message for INVALID_CREDENTIALS (AC5)', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockRejectedValueOnce(
        new ApiError('INVALID_CREDENTIALS', 'Invalid credentials')
      );

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'wrongpassword');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/invalid email or password/i);
        // Should NOT reveal which field was wrong
        expect(alert).not.toHaveTextContent(/wrong password/i);
        expect(alert).not.toHaveTextContent(/email not found/i);
      });
    });

    it('should show retry button for network errors (AC5)', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockRejectedValueOnce(new NetworkError());

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/internet connection/i);
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });
    });

    it('should retry submission when retry button is clicked', async () => {
      const user = userEvent.setup();
      mockLoginUser
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce({ accessToken: 'success-token' });

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(mockLoginUser).toHaveBeenCalledTimes(2);
        expect(mockOnSuccess).toHaveBeenCalledWith('success-token');
      });
    });
  });

  describe('navigation callbacks', () => {
    it('should call onForgotPassword when forgot password link is clicked', async () => {
      const user = userEvent.setup();
      render(
        <LoginForm onSuccess={mockOnSuccess} onForgotPassword={mockOnForgotPassword} />
      );

      await user.click(screen.getByText(/forgot password/i));

      expect(mockOnForgotPassword).toHaveBeenCalled();
    });

    it('should call onSwitchToRegister when sign up link is clicked', async () => {
      const user = userEvent.setup();
      render(
        <LoginForm onSuccess={mockOnSuccess} onSwitchToRegister={mockOnSwitchToRegister} />
      );

      await user.click(screen.getByRole('button', { name: /sign up/i }));

      expect(mockOnSwitchToRegister).toHaveBeenCalled();
    });
  });

  describe('accessibility', () => {
    it('should have aria-invalid on fields with errors', async () => {
      const user = userEvent.setup();
      render(<LoginForm onSuccess={mockOnSuccess} />);

      const emailInput = getEmailInput();
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should have error alerts with role="alert"', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockRejectedValueOnce(
        new ApiError('INVALID_CREDENTIALS', 'Test error')
      );

      render(<LoginForm onSuccess={mockOnSuccess} />);

      await user.type(getEmailInput(), 'john@example.com');
      await user.type(getPasswordInput(), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });
    });
  });
});
