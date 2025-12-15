import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProfileForm } from '@/components/profile/profile-form';
import { updateProfile } from '@/lib/api/user';
import { NetworkError, ApiError } from '@/lib/api/auth';
import type { UserProfile } from '@/lib/types/user';

// Mock the API module
jest.mock('@/lib/api/user', () => ({
  updateProfile: jest.fn(),
}));

// Mock useAuth
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    accessToken: 'mock-access-token',
  }),
}));

const mockUpdateProfile = updateProfile as jest.MockedFunction<typeof updateProfile>;

describe('ProfileForm', () => {
  const mockUser: UserProfile = {
    id: '123',
    email: 'john@example.com',
    name: 'John Doe',
    phone: '+1234567890',
    avatarUrl: null,
    preferences: {
      cuisine: [],
      priceRange: 2,
      notifications: { email: true, sms: false, push: true },
    },
    emailVerifiedAt: new Date('2024-01-15'),
    role: 'user',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-15'),
  };

  const mockOnSuccess = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render form title', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      expect(screen.getByText('Edit Profile')).toBeInTheDocument();
    });

    it('should render email field as disabled', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const emailInput = screen.getByLabelText(/email/i);
      expect(emailInput).toBeDisabled();
      expect(emailInput).toHaveValue('john@example.com');
    });

    it('should render name field with current value', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      expect(nameInput).toHaveValue('John Doe');
    });

    it('should render phone field with current value', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const phoneInput = screen.getByLabelText(/phone/i);
      expect(phoneInput).toHaveValue('+1234567890');
    });

    it('should render Save and Cancel buttons', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should have Save button disabled initially (form not dirty)', () => {
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
    });
  });

  describe('validation', () => {
    it('should show error when name is less than 2 characters', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'J');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
      });
    });

    it('should show error when name is empty', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/required/i)).toBeInTheDocument();
      });
    });

    it('should show error for invalid phone format', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const phoneInput = screen.getByLabelText(/phone/i);
      await user.clear(phoneInput);
      await user.type(phoneInput, 'invalid-phone');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/valid phone number/i)).toBeInTheDocument();
      });
    });

    it('should enable Save button when form is valid and dirty', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });
    });
  });

  describe('form submission', () => {
    it('should call updateProfile with correct data on submit', async () => {
      const user = userEvent.setup();
      const updatedUser = { ...mockUser, name: 'Jane Doe' };
      mockUpdateProfile.mockResolvedValueOnce(updatedUser);

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(mockUpdateProfile).toHaveBeenCalledWith(
          'mock-access-token',
          expect.objectContaining({ name: 'Jane Doe' })
        );
      });
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      let resolveUpdate!: (value: UserProfile) => void;
      const updatePromise = new Promise<UserProfile>((resolve) => {
        resolveUpdate = resolve;
      });
      mockUpdateProfile.mockImplementationOnce(() => updatePromise);

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      // Click and immediately check for loading state
      const clickPromise = user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /saving/i })).toBeInTheDocument();
      });

      // Cleanup - resolve the promise and wait for completion
      resolveUpdate({ ...mockUser, name: 'Jane Doe' });
      await clickPromise;
      await waitFor(() => {
        expect(screen.getByText(/successfully/i)).toBeInTheDocument();
      });
    });

    it('should show success message on successful update', async () => {
      const user = userEvent.setup();
      const updatedUser = { ...mockUser, name: 'Jane Doe' };
      mockUpdateProfile.mockResolvedValueOnce(updatedUser);

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByText(/successfully/i)).toBeInTheDocument();
      });

      // Wait for the timeout callback (1 second delay in component)
      await waitFor(
        () => {
          expect(mockOnSuccess).toHaveBeenCalledWith(updatedUser);
        },
        { timeout: 2000 }
      );
    });
  });

  describe('error handling', () => {
    it('should display API error message', async () => {
      const user = userEvent.setup();
      mockUpdateProfile.mockRejectedValueOnce(
        new ApiError('VALIDATION_ERROR', 'Name is invalid')
      );

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Name is invalid');
      });
    });

    it('should show retry button for network errors', async () => {
      const user = userEvent.setup();
      mockUpdateProfile.mockRejectedValueOnce(new NetworkError());

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });
    });

    it('should retry submission when retry button is clicked', async () => {
      const user = userEvent.setup();
      const updatedUser = { ...mockUser, name: 'Jane Doe' };
      mockUpdateProfile
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce(updatedUser);

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /try again/i }));

      await waitFor(() => {
        expect(mockUpdateProfile).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('cancel functionality', () => {
    it('should call onCancel when Cancel button is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockOnCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('accessibility', () => {
    it('should have aria-invalid on fields with errors', async () => {
      const user = userEvent.setup();
      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.tab();

      await waitFor(() => {
        expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should have error alerts with role="alert"', async () => {
      const user = userEvent.setup();
      mockUpdateProfile.mockRejectedValueOnce(new ApiError('ERROR', 'Test error'));

      render(<ProfileForm user={mockUser} onSuccess={mockOnSuccess} onCancel={mockOnCancel} />);

      const nameInput = screen.getByLabelText(/name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled();
      });

      await user.click(screen.getByRole('button', { name: /save/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });
    });
  });
});
