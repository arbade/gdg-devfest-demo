import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FavoriteButton } from '@/components/restaurant/FavoriteButton';

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock auth context
const mockUseAuth = jest.fn();
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock useFavorites hook
const mockToggleFavorite = jest.fn();
const mockIsFavorite = jest.fn();
jest.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => ({
    isFavorite: mockIsFavorite,
    toggleFavorite: mockToggleFavorite,
    isOperating: false,
  }),
}));

describe('FavoriteButton', () => {
  const restaurantId = '123e4567-e89b-12d3-a456-426614174000';

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      accessToken: 'test-token',
    });
    mockIsFavorite.mockReturnValue(false);
    mockToggleFavorite.mockResolvedValue(true);
  });

  describe('rendering', () => {
    it('should render heart icon button', () => {
      render(<FavoriteButton restaurantId={restaurantId} />);

      const button = screen.getByRole('button', { name: /add to favorites/i });
      expect(button).toBeInTheDocument();
    });

    it('should show outline heart when not favorited', () => {
      mockIsFavorite.mockReturnValue(false);

      render(<FavoriteButton restaurantId={restaurantId} />);

      const button = screen.getByRole('button');
      // Heart should not have fill-red-500 class
      const heart = button.querySelector('svg');
      expect(heart).not.toHaveClass('fill-red-500');
    });

    it('should show filled heart when favorited', () => {
      mockIsFavorite.mockReturnValue(true);

      render(<FavoriteButton restaurantId={restaurantId} />);

      const button = screen.getByRole('button', { name: /remove from favorites/i });
      const heart = button.querySelector('svg');
      expect(heart).toHaveClass('fill-red-500');
    });

    it('should have correct aria-pressed state', () => {
      mockIsFavorite.mockReturnValue(true);

      render(<FavoriteButton restaurantId={restaurantId} />);

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-pressed', 'true');
    });
  });

  describe('interactions - authenticated user', () => {
    it('should call toggleFavorite when clicked', async () => {
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        accessToken: 'test-token',
      });

      render(<FavoriteButton restaurantId={restaurantId} />);

      await user.click(screen.getByRole('button'));

      expect(mockToggleFavorite).toHaveBeenCalledWith(restaurantId);
    });

    it('should call onToggle callback when favorite is toggled', async () => {
      const user = userEvent.setup();
      const onToggle = jest.fn();
      mockToggleFavorite.mockResolvedValue(true);

      render(<FavoriteButton restaurantId={restaurantId} onToggle={onToggle} />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(onToggle).toHaveBeenCalledWith(true);
      });
    });

    it('should prevent event propagation (for use in cards)', async () => {
      const user = userEvent.setup();
      const parentClickHandler = jest.fn();

      render(
        <div onClick={parentClickHandler}>
          <FavoriteButton restaurantId={restaurantId} />
        </div>
      );

      await user.click(screen.getByRole('button'));

      expect(parentClickHandler).not.toHaveBeenCalled();
    });
  });

  describe('interactions - unauthenticated user (AC5)', () => {
    it('should redirect to login when not authenticated', async () => {
      const user = userEvent.setup();
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      render(<FavoriteButton restaurantId={restaurantId} />);

      await user.click(screen.getByRole('button'));

      expect(mockPush).toHaveBeenCalledWith(
        expect.stringContaining('/login')
      );
      expect(mockPush).toHaveBeenCalledWith(
        expect.stringContaining(`restaurantId=${restaurantId}`)
      );
      expect(mockToggleFavorite).not.toHaveBeenCalled();
    });
  });

  describe('size variants', () => {
    it('should apply small size class', () => {
      render(<FavoriteButton restaurantId={restaurantId} size="sm" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-8', 'w-8');
    });

    it('should apply medium size class (default)', () => {
      render(<FavoriteButton restaurantId={restaurantId} />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-10', 'w-10');
    });

    it('should apply large size class', () => {
      render(<FavoriteButton restaurantId={restaurantId} size="lg" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-12', 'w-12');
    });
  });

  describe('variant styles', () => {
    it('should apply overlay variant styles', () => {
      render(<FavoriteButton restaurantId={restaurantId} variant="overlay" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('bg-black/30');
    });

    it('should apply ghost variant styles (default)', () => {
      render(<FavoriteButton restaurantId={restaurantId} variant="ghost" />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('hover:bg-muted');
    });
  });

  describe('accessibility', () => {
    it('should have accessible label when not favorited', () => {
      mockIsFavorite.mockReturnValue(false);

      render(<FavoriteButton restaurantId={restaurantId} />);

      expect(screen.getByLabelText('Add to favorites')).toBeInTheDocument();
    });

    it('should have accessible label when favorited', () => {
      mockIsFavorite.mockReturnValue(true);

      render(<FavoriteButton restaurantId={restaurantId} />);

      expect(screen.getByLabelText('Remove from favorites')).toBeInTheDocument();
    });
  });
});
