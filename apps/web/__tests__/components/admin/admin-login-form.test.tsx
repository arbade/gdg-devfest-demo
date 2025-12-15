import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';

import { AdminLoginForm } from '@/components/admin/admin-login-form';

// Mock the auth API
jest.mock('@/lib/api/auth', () => ({
  loginAdmin: jest.fn(),
  getErrorMessage: jest.fn((error) => error.message || 'An error occurred'),
  NetworkError: class extends Error {
    constructor(message?: string) {
      super(message);
      this.name = 'NetworkError';
    }
  },
}));

// Mock react-hook-form
const mockUseForm = jest.fn(() => ({
  register: jest.fn(),
  handleSubmit: jest.fn((fn) => fn),
  formState: { errors: {}, isValid: true },
  getValues: jest.fn(() => ({ email: 'admin@test.com', password: 'password123' })),
}));

jest.mock('react-hook-form', () => ({
  useForm: mockUseForm,
}));

// Mock the auth context
const mockUseAuth = jest.fn(() => ({
  login: jest.fn(),
}));

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: mockUseAuth,
}));

import { loginAdmin, getErrorMessage } from '@/lib/api/auth';
import { useAuth } from '@/lib/auth/auth-context';

const mockLoginAdmin = loginAdmin as jest.MockedFunction<typeof loginAdmin>;
const mockGetErrorMessage = getErrorMessage as jest.MockedFunction<typeof getErrorMessage>;

describe('AdminLoginForm', () => {
  const mockOnSuccess = jest.fn();
  const mockLogin = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({ login: mockLogin });
  });

  it('renders admin login form with correct elements', () => {
    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    expect(screen.getByText('Admin Portal')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In as Admin' })).toBeInTheDocument();
    expect(screen.getByText('This portal is restricted to authorized administrators only.')).toBeInTheDocument();
  });

  it('shows loading state during submission', async () => {
    mockLoginAdmin.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    const submitButton = screen.getByRole('button', { name: 'Sign In as Admin' });
    fireEvent.click(submitButton);

    expect(screen.getByText('Signing in...')).toBeInTheDocument();

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('handles successful admin login', async () => {
    mockLoginAdmin.mockResolvedValue({ accessToken: 'admin-token-123' });

    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    const submitButton = screen.getByRole('button', { name: 'Sign In as Admin' });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockLoginAdmin).toHaveBeenCalledWith({
        email: 'admin@test.com',
        password: 'password123',
      });
      expect(mockLogin).toHaveBeenCalledWith('admin-token-123');
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it('displays error message on login failure', async () => {
    const errorMessage = 'Invalid credentials';
    mockLoginAdmin.mockRejectedValue(new Error(errorMessage));
    mockGetErrorMessage.mockReturnValue(errorMessage);

    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    const submitButton = screen.getByRole('button', { name: 'Sign In as Admin' });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });
  });

  it('disables form during loading', () => {
    mockLoginAdmin.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    const submitButton = screen.getByRole('button', { name: 'Sign In as Admin' });
    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Password');

    fireEvent.click(submitButton);

    expect(submitButton).toBeDisabled();
    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();
  });

  it('toggles password visibility', () => {
    render(<AdminLoginForm onSuccess={mockOnSuccess} />);

    const passwordInput = screen.getByLabelText('Password');
    const toggleButton = screen.getByLabelText('Show password');

    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });
});
