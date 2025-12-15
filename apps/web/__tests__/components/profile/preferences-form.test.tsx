import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PreferencesForm } from '@/components/profile/preferences-form';
import { useAuth } from '@/lib/auth/auth-context';
import { updatePreferences } from '@/lib/api/user';
import type { UserPreferences, UserProfile } from '@/lib/types/user';

// Mock ResizeObserver for Radix UI components
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock auth context
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: jest.fn(),
}));

// Mock API functions
jest.mock('@/lib/api/user', () => ({
  updatePreferences: jest.fn(),
}));

jest.mock('@/lib/api/auth', () => ({
  getErrorMessage: jest.fn((err) => err?.message || 'Error'),
  NetworkError: class NetworkError extends Error {
    constructor(message = 'Network error') {
      super(message);
      this.name = 'NetworkError';
    }
  },
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockUpdatePreferences = updatePreferences as jest.MockedFunction<typeof updatePreferences>;

describe('PreferencesForm', () => {
  const mockPreferences: UserPreferences = {
    cuisine: ['Italian'],
    priceRange: 2,
    notifications: {
      email: true,
      sms: false,
      push: true,
    },
  };

  const mockUpdatedProfile: UserProfile = {
    id: '123',
    email: 'john@example.com',
    name: 'John Doe',
    phone: null,
    avatarUrl: null,
    preferences: {
      cuisine: ['Italian', 'Japanese'],
      priceRange: 3,
      notifications: { email: true, sms: true, push: true },
    },
    emailVerifiedAt: new Date(),
    role: 'user',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockOnSuccess = jest.fn();
  const mockOnCancel = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: '123', email: 'john@example.com', name: 'John Doe' },
      accessToken: 'test-token',
      login: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
    });
    mockUpdatePreferences.mockResolvedValue(mockUpdatedProfile);
  });

  describe('rendering', () => {
    it('should render the form title', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByText('Edit Preferences')).toBeInTheDocument();
    });

    it('should render all cuisine checkboxes', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByLabelText('Italian')).toBeInTheDocument();
      expect(screen.getByLabelText('Japanese')).toBeInTheDocument();
      expect(screen.getByLabelText('Chinese')).toBeInTheDocument();
      expect(screen.getByLabelText('Mexican')).toBeInTheDocument();
    });

    it('should render price range buttons', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      // Price range buttons should exist (4 of them)
      const priceButtons = screen.getAllByRole('radio');
      expect(priceButtons).toHaveLength(4);
    });

    it('should render notification toggles', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByLabelText(/email notifications/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/sms notifications/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/push notifications/i)).toBeInTheDocument();
    });

    it('should render Save and Cancel buttons', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByRole('button', { name: /save preferences/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should pre-select existing cuisine preferences', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      const italianCheckbox = screen.getByLabelText('Italian');
      expect(italianCheckbox).toBeChecked();
    });
  });

  describe('interactions', () => {
    it('should toggle cuisine selection', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      const japaneseCheckbox = screen.getByLabelText('Japanese');
      expect(japaneseCheckbox).not.toBeChecked();

      await user.click(japaneseCheckbox);
      expect(japaneseCheckbox).toBeChecked();
    });

    it('should change price range selection', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      // Find the $$$  (Upscale) button - need to match exact $ symbols
      const priceButtons = screen.getAllByRole('radio');
      const upscaleButton = priceButtons[2]; // Third button is $$$
      await user.click(upscaleButton);

      expect(upscaleButton).toHaveAttribute('aria-checked', 'true');
    });

    it('should call onCancel when Cancel button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockOnCancel).toHaveBeenCalledTimes(1);
    });

    it('should call updatePreferences API on form submission', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      // Make a change to enable submit button
      await user.click(screen.getByLabelText('Japanese'));

      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(mockUpdatePreferences).toHaveBeenCalledWith('test-token', expect.any(Object));
      });
    });

    it('should show success message after successful save', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent(
          'Preferences updated successfully!'
        );
      });
    });
  });

  describe('loading state', () => {
    it('should show loading text while saving', async () => {
      // Make the API call hang
      mockUpdatePreferences.mockImplementation(() => new Promise(() => {}));

      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /saving/i })).toBeInTheDocument();
      });
    });

    it('should disable form controls while loading', async () => {
      mockUpdatePreferences.mockImplementation(() => new Promise(() => {}));

      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(screen.getByLabelText('Japanese')).toBeDisabled();
        expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
      });
    });
  });

  describe('error handling', () => {
    it('should display error message on API failure', async () => {
      mockUpdatePreferences.mockRejectedValue(new Error('Failed to update'));

      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });
    });

    it('should show retry button for network errors', async () => {
      const { NetworkError } = jest.requireMock('@/lib/api/auth');
      mockUpdatePreferences.mockRejectedValue(new NetworkError());

      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
      });
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels for cuisine group', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByRole('group', { name: /favorite cuisines/i })).toBeInTheDocument();
    });

    it('should have proper ARIA labels for price range', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByRole('radiogroup', { name: /price range/i })).toBeInTheDocument();
    });
  });

  describe('validation', () => {
    it('should disable save button when form is not dirty', () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByRole('button', { name: /save preferences/i })).toBeDisabled();
    });

    it('should enable save button after making changes', async () => {
      const user = userEvent.setup();
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      await user.click(screen.getByLabelText('Japanese'));

      expect(screen.getByRole('button', { name: /save preferences/i })).toBeEnabled();
    });
  });

  describe('notification warning (AC4)', () => {
    it('should show warning when all notifications are disabled', async () => {
      const user = userEvent.setup();
      // Start with all notifications enabled
      const prefsAllEnabled = {
        ...mockPreferences,
        notifications: { email: true, sms: true, push: true },
      };

      render(
        <PreferencesForm
          preferences={prefsAllEnabled}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      // Disable all notifications
      await user.click(screen.getByLabelText(/email notifications/i));
      await user.click(screen.getByLabelText(/sms notifications/i));
      await user.click(screen.getByLabelText(/push notifications/i));

      // Warning should appear
      await waitFor(() => {
        expect(screen.getByText(/all notifications are disabled/i)).toBeInTheDocument();
      });
    });

    it('should not show warning when at least one notification is enabled', async () => {
      render(
        <PreferencesForm
          preferences={mockPreferences}
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      );

      // Email and push are enabled by default, SMS is off
      expect(screen.queryByText(/all notifications are disabled/i)).not.toBeInTheDocument();
    });
  });
});
