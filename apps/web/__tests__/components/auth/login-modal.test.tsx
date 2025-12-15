import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginModal } from '@/components/auth/login-modal';
import { loginUser, NetworkError, ApiError } from '@/lib/api/auth';

// Mock the API module
jest.mock('@/lib/api/auth', () => ({
  loginUser: jest.fn(),
  getErrorMessage: jest.requireActual('@/lib/api/auth').getErrorMessage,
  NetworkError: jest.requireActual('@/lib/api/auth').NetworkError,
  ApiError: jest.requireActual('@/lib/api/auth').ApiError,
}));

const mockLoginUser = loginUser as jest.MockedFunction<typeof loginUser>;

describe('LoginModal', () => {
  const mockOnOpenChange = jest.fn();
  const mockOnSuccess = jest.fn();
  const mockOnSwitchToRegister = jest.fn();
  const mockOnForgotPassword = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render modal when open is true', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Welcome Back')).toBeInTheDocument();
    });

    it('should not render modal when open is false', () => {
      render(
        <LoginModal
          open={false}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should render modal title and description', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Welcome Back')).toBeInTheDocument();
      expect(screen.getByText(/log in to your account/i)).toBeInTheDocument();
    });

    it('should render login form inside modal', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter your password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
    });
  });

  describe('modal close behavior (AC1)', () => {
    it('should call onOpenChange with false when close button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      // Radix Dialog has a close button with aria-label
      const closeButton = screen.getByRole('button', { name: /close/i });
      await user.click(closeButton);

      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });

    it('should call onOpenChange with false when Escape key is pressed', async () => {
      const user = userEvent.setup();
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      await user.keyboard('{Escape}');

      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('accessibility (AC6)', () => {
    it('should have proper dialog role', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should have accessible title', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAccessibleName();
    });

    it('should trap focus within modal when open', async () => {
      const user = userEvent.setup();
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      // Tab through the form elements - focus should stay in modal
      const emailInput = screen.getByLabelText(/email/i);
      emailInput.focus();
      expect(document.activeElement).toBe(emailInput);

      // Multiple tabs should cycle through modal elements
      await user.tab();
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    });
  });

  describe('onSuccess callback (AC4)', () => {
    it('should call onSuccess with access token and close modal on successful login', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockResolvedValueOnce({ accessToken: 'test-token-123' });

      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      await user.type(screen.getByLabelText(/email/i), 'john@example.com');
      await user.type(screen.getByPlaceholderText(/enter your password/i), 'Password123');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith('test-token-123');
        expect(mockOnOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('onSwitchToRegister callback (AC7)', () => {
    it('should render sign up link when onSwitchToRegister is provided', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
        />
      );

      expect(screen.getByRole('button', { name: /sign up/i })).toBeInTheDocument();
    });

    it('should call onSwitchToRegister and close modal when sign up is clicked', async () => {
      const user = userEvent.setup();
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
          onSwitchToRegister={mockOnSwitchToRegister}
        />
      );

      await user.click(screen.getByRole('button', { name: /sign up/i }));

      expect(mockOnSwitchToRegister).toHaveBeenCalled();
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('onForgotPassword callback', () => {
    it('should render forgot password link when onForgotPassword is provided', () => {
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
          onForgotPassword={mockOnForgotPassword}
        />
      );

      expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
    });

    it('should call onForgotPassword and close modal when forgot password is clicked', async () => {
      const user = userEvent.setup();
      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
          onForgotPassword={mockOnForgotPassword}
        />
      );

      await user.click(screen.getByText(/forgot password/i));

      expect(mockOnForgotPassword).toHaveBeenCalled();
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('error handling', () => {
    it('should display error message on login failure', async () => {
      const user = userEvent.setup();
      mockLoginUser.mockRejectedValueOnce(
        new ApiError('INVALID_CREDENTIALS', 'Invalid credentials')
      );

      render(
        <LoginModal
          open={true}
          onOpenChange={mockOnOpenChange}
          onSuccess={mockOnSuccess}
        />
      );

      await user.type(screen.getByLabelText(/email/i), 'john@example.com');
      await user.type(screen.getByPlaceholderText(/enter your password/i), 'wrongpassword');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /log in/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /log in/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/invalid email or password/i);
      });

      // Modal should NOT close on error
      expect(mockOnOpenChange).not.toHaveBeenCalledWith(false);
    });
  });
});
