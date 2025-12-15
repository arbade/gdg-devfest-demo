import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProfileView } from '@/components/profile/profile-view';
import type { UserProfile } from '@/lib/types/user';

describe('ProfileView', () => {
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

  const mockOnEdit = jest.fn();
  const mockOnLogout = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render user name', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    it('should render user email', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('john@example.com')).toBeInTheDocument();
    });

    it('should render phone number when provided', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('+1234567890')).toBeInTheDocument();
    });

    it('should show "Not provided" when phone is null', () => {
      const userWithoutPhone = { ...mockUser, phone: null };
      render(<ProfileView user={userWithoutPhone} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('Not provided')).toBeInTheDocument();
    });

    it('should render avatar with initials fallback', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('JD')).toBeInTheDocument();
    });

    it('should show email verification status as Verified', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('Verified')).toBeInTheDocument();
    });

    it('should show email verification status as Pending when not verified', () => {
      const unverifiedUser = { ...mockUser, emailVerifiedAt: null };
      render(<ProfileView user={unverifiedUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('should render Edit Profile button', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByRole('button', { name: /edit profile/i })).toBeInTheDocument();
    });

    it('should render Log Out button', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
    });
  });

  describe('interactions', () => {
    it('should call onEdit when Edit Profile button is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      await user.click(screen.getByRole('button', { name: /edit profile/i }));

      expect(mockOnEdit).toHaveBeenCalledTimes(1);
    });

    it('should call onLogout when Log Out button is clicked', async () => {
      const user = userEvent.setup();
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      await user.click(screen.getByRole('button', { name: /log out/i }));

      expect(mockOnLogout).toHaveBeenCalledTimes(1);
    });
  });

  describe('date formatting', () => {
    it('should format member since date correctly', () => {
      render(<ProfileView user={mockUser} onEdit={mockOnEdit} onLogout={mockOnLogout} />);

      // The date should be formatted as "January 1, 2024"
      expect(screen.getByText(/January 1, 2024/)).toBeInTheDocument();
    });
  });
});
