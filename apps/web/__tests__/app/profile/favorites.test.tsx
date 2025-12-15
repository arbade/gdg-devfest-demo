import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FavoritesPage from '@/app/profile/favorites/page';

// Mock next/navigation
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock next/link
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
});

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    return <img src={src} alt={alt} data-testid="next-image" />;
  },
}));

// Mock auth context
const mockUseAuth = jest.fn();
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock useFavorites hook
const mockRefresh = jest.fn();
const mockLoadMore = jest.fn();
const mockIsFavorite = jest.fn().mockReturnValue(false);
const mockToggleFavorite = jest.fn().mockResolvedValue(true);
const mockUseFavorites = jest.fn();
jest.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => mockUseFavorites(),
}));

describe('FavoritesPage', () => {
  const mockFavorite = {
    id: 'fav-1',
    userId: 'user-1',
    restaurantId: '123',
    createdAt: '2025-01-01T00:00:00Z',
    restaurant: {
      id: '123',
      name: 'Test Restaurant',
      slug: 'test-restaurant',
      cuisine: ['Italian', 'Pizza'],
      priceRange: 2,
      rating: 4.5,
      reviewCount: 100,
      photos: ['https://example.com/photo.jpg'],
      address: { city: 'San Francisco', state: 'CA' },
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      accessToken: 'test-token',
    });
    mockUseFavorites.mockReturnValue({
      favorites: [],
      total: 0,
      isLoading: false,
      hasMore: false,
      loadMore: mockLoadMore,
      refresh: mockRefresh,
      isFavorite: mockIsFavorite,
      toggleFavorite: mockToggleFavorite,
      isOperating: false,
    });
  });

  describe('authentication', () => {
    it('should redirect to login when not authenticated', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: false,
        accessToken: null,
      });

      render(<FavoritesPage />);

      expect(mockPush).toHaveBeenCalledWith('/login?returnUrl=/profile/favorites');
    });

    it('should not redirect when authenticated', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        accessToken: 'test-token',
      });

      render(<FavoritesPage />);

      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe('header', () => {
    it('should display page title', () => {
      render(<FavoritesPage />);

      expect(screen.getByRole('heading', { name: /my favorites/i })).toBeInTheDocument();
    });

    it('should display favorites count when loaded', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 5,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      expect(screen.getByText(/5 restaurants saved/i)).toBeInTheDocument();
    });

    it('should have back button to profile', () => {
      render(<FavoritesPage />);

      const backLink = screen.getByRole('link', { name: /back to profile/i });
      expect(backLink).toHaveAttribute('href', '/profile');
    });
  });

  describe('loading state', () => {
    it('should show loading skeletons while fetching', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [],
        total: 0,
        isLoading: true,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      // Should have skeleton cards
      const skeletons = document.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe('empty state (AC6)', () => {
    it('should show empty state when no favorites', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [],
        total: 0,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      expect(screen.getByText(/no favorites yet/i)).toBeInTheDocument();
      expect(screen.getByText(/start exploring restaurants/i)).toBeInTheDocument();
    });

    it('should have CTA to discover restaurants', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [],
        total: 0,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      const ctaButton = screen.getByRole('link', { name: /discover restaurants/i });
      expect(ctaButton).toHaveAttribute('href', '/');
    });
  });

  describe('favorites grid (AC3)', () => {
    it('should display favorite restaurants in grid', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 1,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      expect(screen.getByText('Test Restaurant')).toBeInTheDocument();
      expect(screen.getByText(/italian/i)).toBeInTheDocument();
    });

    it('should link restaurant cards to detail page', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 1,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      const restaurantLink = screen.getByRole('link', { name: /test restaurant/i });
      expect(restaurantLink).toHaveAttribute('href', '/restaurants/test-restaurant');
    });
  });

  describe('pagination', () => {
    it('should show load more button when hasMore is true', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 25,
        isLoading: false,
        hasMore: true,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      expect(screen.getByRole('button', { name: /load more/i })).toBeInTheDocument();
    });

    it('should NOT show load more button when hasMore is false', () => {
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 1,
        isLoading: false,
        hasMore: false,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
    });

    it('should call loadMore when button clicked', async () => {
      const user = userEvent.setup();
      mockUseFavorites.mockReturnValue({
        favorites: [mockFavorite],
        total: 25,
        isLoading: false,
        hasMore: true,
        loadMore: mockLoadMore,
        refresh: mockRefresh,
        isFavorite: mockIsFavorite,
        toggleFavorite: mockToggleFavorite,
        isOperating: false,
      });

      render(<FavoritesPage />);

      await user.click(screen.getByRole('button', { name: /load more/i }));

      expect(mockLoadMore).toHaveBeenCalled();
    });
  });

  describe('data fetching', () => {
    it('should call refresh on mount when authenticated', () => {
      mockUseAuth.mockReturnValue({
        isAuthenticated: true,
        accessToken: 'test-token',
      });

      render(<FavoritesPage />);

      expect(mockRefresh).toHaveBeenCalled();
    });
  });
});
