import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfilePage from '@/app/profile/page';
import { useAuth } from '@/lib/auth/auth-context';
import { getProfile, updatePreferences } from '@/lib/api/user';
import { logoutUser as logoutApi } from '@/lib/api/auth';
import type { UserProfile } from '@/lib/types/user';

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock auth context
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: jest.fn(),
}));

// Mock ResizeObserver for Radix UI components
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock API functions
jest.mock('@/lib/api/user', () => ({
  getProfile: jest.fn(),
  updatePreferences: jest.fn(),
}));

jest.mock('@/lib/api/auth', () => ({
  logoutUser: jest.fn(),
  getErrorMessage: jest.fn((err) => err?.message || 'Error'),
  NetworkError: class NetworkError extends Error {
    constructor(message = 'Network error') {
      super(message);
      this.name = 'NetworkError';
    }
  },
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockGetProfile = getProfile as jest.MockedFunction<typeof getProfile>;
const mockUpdatePreferences = updatePreferences as jest.MockedFunction<typeof updatePreferences>;
const mockLogoutApi = logoutApi as jest.MockedFunction<typeof logoutApi>;

describe('ProfilePage', () => {
  const mockUser = {
    id: '123',
    email: 'john@example.com',
    name: 'John Doe',
  };

  const mockFullProfile: UserProfile = {
    id: '123',
    email: 'john@example.com',
    name: 'John Doe',
    phone: '+1234567890',
    avatarUrl: null,
    preferences: {
      cuisine: ['Italian'],
      priceRange: 2,
      notifications: { email: true, sms: false, push: true },
    },
    emailVerifiedAt: new Date('2024-01-15'),
    role: 'user',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-15'),
  };

  const mockLogout = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetProfile.mockResolvedValue(mockFullProfile);
  });

  describe('authentication redirect (AC1)', () => {
    it('should redirect to home when not authenticated', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        user: null,
        accessToken: null,
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });

      render(<ProfilePage />);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });

    it('should not redirect when authenticated', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });

      render(<ProfilePage />);

      await waitFor(() => {
        expect(mockPush).not.toHaveBeenCalled();
      });
    });
  });

  describe('loading state (AC1)', () => {
    it('should show loading state initially', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });

      // Make getProfile hang to simulate loading
      mockGetProfile.mockImplementation(() => new Promise(() => {}));

      render(<ProfilePage />);

      expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });

    it('should show profile after loading completes', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });

      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });
    });
  });

  describe('profile display (AC2)', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });
    });

    it('should fetch and display profile data from API', async () => {
      render(<ProfilePage />);

      await waitFor(() => {
        expect(mockGetProfile).toHaveBeenCalledWith('test-token');
      });

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('john@example.com')).toBeInTheDocument();
        expect(screen.getByText('+1234567890')).toBeInTheDocument();
      });
    });

    it('should display email verification status', async () => {
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('Verified')).toBeInTheDocument();
      });
    });

    it('should display member since date from API', async () => {
      render(<ProfilePage />);

      await waitFor(() => {
        // Should show January 1, 2024 from mockFullProfile.createdAt
        expect(screen.getByText(/January 1, 2024/)).toBeInTheDocument();
      });
    });
  });

  describe('edit mode (AC3)', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });
    });

    it('should switch to edit mode when Edit Profile is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit profile/i }));

      await waitFor(() => {
        expect(screen.getByText('Edit Profile')).toBeInTheDocument();
        expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      });
    });

    it('should return to view mode when Cancel is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit profile/i }));

      await waitFor(() => {
        expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      await waitFor(() => {
        expect(screen.queryByLabelText(/name/i)).not.toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });
    });
  });

  describe('logout functionality (AC6)', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });
      mockLogoutApi.mockResolvedValue(undefined);
    });

    it('should call logout API and redirect when Log Out is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /log out/i }));

      await waitFor(() => {
        expect(mockLogoutApi).toHaveBeenCalled();
        expect(mockLogout).toHaveBeenCalled();
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });

    it('should still logout locally even if API fails', async () => {
      const user = userEvent.setup();
      mockLogoutApi.mockRejectedValue(new Error('API failed'));

      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /log out/i }));

      await waitFor(() => {
        expect(mockLogout).toHaveBeenCalled();
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });
  });

  describe('error handling', () => {
    it('should fall back to auth context user if getProfile fails', async () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });
      mockGetProfile.mockRejectedValue(new Error('Failed to fetch'));

      render(<ProfilePage />);

      // Should still display user name from context
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
      });
    });
  });

  describe('preferences integration (Story 2-11)', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        user: mockUser,
        accessToken: 'test-token',
        login: jest.fn(),
        logout: mockLogout,
        isLoading: false,
      });
    });

    it('should display preferences section with current values', async () => {
      render(<ProfilePage />);

      await waitFor(() => {
        // Check preferences section renders
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
        // Check cuisine badges
        expect(screen.getByText('Italian')).toBeInTheDocument();
        // Check price range
        expect(screen.getByText('$$')).toBeInTheDocument();
        expect(screen.getByText('(Moderate)')).toBeInTheDocument();
      });
    });

    it('should switch to preferences edit mode when Edit Preferences is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit preferences/i }));

      await waitFor(() => {
        expect(screen.getByText('Edit Preferences')).toBeInTheDocument();
        expect(screen.getByLabelText('Italian')).toBeInTheDocument();
        expect(screen.getByLabelText(/email notifications/i)).toBeInTheDocument();
      });
    });

    it('should return to preferences view when Cancel is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit preferences/i }));

      await waitFor(() => {
        // In edit mode, the title is "Edit Preferences" and form has checkboxes
        expect(screen.getByText('Edit Preferences')).toBeInTheDocument();
        expect(screen.getByLabelText('Italian')).toBeInTheDocument();
      });

      // Click Cancel button (need to find the one in preferences form, not profile form)
      const cancelButtons = screen.getAllByRole('button', { name: /cancel/i });
      await user.click(cancelButtons[0]);

      await waitFor(() => {
        // Back in view mode - "Dining Preferences" title and no cuisine checkboxes
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
        expect(screen.queryByLabelText('Italian')).not.toBeInTheDocument();
      });
    });

    it('should update preferences and return to view mode on successful save', async () => {
      const user = userEvent.setup();
      const updatedProfile: UserProfile = {
        ...mockFullProfile,
        preferences: {
          cuisine: ['Italian', 'Japanese'],
          priceRange: 3,
          notifications: { email: true, sms: true, push: true },
        },
      };
      mockUpdatePreferences.mockResolvedValue(updatedProfile);

      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit preferences/i }));

      await waitFor(() => {
        expect(screen.getByLabelText('Japanese')).toBeInTheDocument();
      });

      // Select Japanese cuisine
      await user.click(screen.getByLabelText('Japanese'));

      // Save preferences
      await user.click(screen.getByRole('button', { name: /save preferences/i }));

      // Check success message appears
      await waitFor(() => {
        expect(screen.getByRole('status')).toHaveTextContent('Preferences updated successfully!');
      });

      // After timeout, should return to view mode with updated data
      await waitFor(
        () => {
          expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
          expect(screen.getByText('Japanese')).toBeInTheDocument();
        },
        { timeout: 2000 }
      );
    });

    it('should show warning when all notifications are disabled', async () => {
      const user = userEvent.setup();
      render(<ProfilePage />);

      await waitFor(() => {
        expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /edit preferences/i }));

      await waitFor(() => {
        expect(screen.getByLabelText(/email notifications/i)).toBeInTheDocument();
      });

      // Disable all notifications (email and push are on by default)
      const emailSwitch = screen.getByLabelText(/email notifications/i);
      const pushSwitch = screen.getByLabelText(/push notifications/i);

      await user.click(emailSwitch);
      await user.click(pushSwitch);

      // Warning should appear
      await waitFor(() => {
        expect(
          screen.getByText(/all notifications are disabled/i)
        ).toBeInTheDocument();
      });
    });
  });
});
