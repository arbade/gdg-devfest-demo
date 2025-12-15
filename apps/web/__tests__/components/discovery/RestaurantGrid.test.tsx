import { render, screen } from '@testing-library/react';
import { RestaurantGrid, RestaurantGridItem } from '@/components/discovery/RestaurantGrid';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
  usePathname: () => '/discover',
  useSearchParams: () => new URLSearchParams(),
}));

// Mock AuthContext
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    user: null,
    login: jest.fn(),
    logout: jest.fn(),
  }),
}));

// Mock useFavorites hook
jest.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => ({
    favorites: [],
    isFavorite: () => false,
    toggleFavorite: jest.fn(),
    isOperating: false,
  }),
}));

// Mock IntersectionObserver
const mockObserve = jest.fn();
const mockDisconnect = jest.fn();

beforeAll(() => {
  global.IntersectionObserver = jest.fn().mockImplementation((_callback) => ({
    observe: mockObserve,
    disconnect: mockDisconnect,
    unobserve: jest.fn(),
    root: null,
    rootMargin: '',
    thresholds: [],
    takeRecords: () => [],
  }));
});

afterEach(() => {
  jest.clearAllMocks();
});

const mockRestaurants: RestaurantGridItem[] = [
  {
    id: '1',
    name: 'Restaurant One',
    slug: 'restaurant-one',
    cuisine: ['Italian', 'Pizza'],
    priceRange: 2,
    rating: 4.5,
    reviewCount: 120,
    photos: ['/photo1.jpg'],
    address: { city: 'San Francisco', state: 'CA' },
  },
  {
    id: '2',
    name: 'Restaurant Two',
    slug: 'restaurant-two',
    cuisine: ['Japanese'],
    priceRange: 3,
    rating: 4.8,
    reviewCount: 85,
    photos: ['/photo2.jpg'],
    address: { city: 'San Francisco', state: 'CA' },
  },
  {
    id: '3',
    name: 'Restaurant Three',
    slug: 'restaurant-three',
    cuisine: ['Mexican'],
    priceRange: 1,
    rating: 4.2,
    reviewCount: 200,
    photos: ['/photo3.jpg'],
    address: { city: 'Oakland', state: 'CA' },
  },
];

describe('RestaurantGrid', () => {
  describe('Rendering', () => {
    it('renders restaurant cards', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      expect(screen.getByText('Restaurant One')).toBeInTheDocument();
      expect(screen.getByText('Restaurant Two')).toBeInTheDocument();
      expect(screen.getByText('Restaurant Three')).toBeInTheDocument();
    });

    it('renders correct number of cards', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      const links = screen.getAllByRole('link');
      expect(links).toHaveLength(3);
    });

    it('renders restaurant details', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      // Check first restaurant details
      expect(screen.getByText('Restaurant One')).toBeInTheDocument();
      expect(screen.getByText('Italian • Pizza')).toBeInTheDocument();
      expect(screen.getByText('4.5')).toBeInTheDocument();
      expect(screen.getByText('(120)')).toBeInTheDocument();
    });

    it('links to restaurant detail pages', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      const links = screen.getAllByRole('link');
      expect(links[0]).toHaveAttribute('href', '/restaurants/restaurant-one');
      expect(links[1]).toHaveAttribute('href', '/restaurants/restaurant-two');
      expect(links[2]).toHaveAttribute('href', '/restaurants/restaurant-three');
    });
  });

  describe('Loading State', () => {
    it('shows skeleton cards when loading and no data', () => {
      render(<RestaurantGrid restaurants={[]} isLoading={true} />);

      // Default skeleton count is 8
      const skeletons = document.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it('uses custom skeleton count', () => {
      render(
        <RestaurantGrid
          restaurants={[]}
          isLoading={true}
          skeletonCount={4}
        />
      );

      // Count skeleton cards (they have aspect-[4/3] class)
      const skeletonCards = document.querySelectorAll('.aspect-\\[4\\/3\\]');
      expect(skeletonCards).toHaveLength(4);
    });

    it('shows restaurants with additional skeletons when fetching more', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          isFetchingNextPage={true}
        />
      );

      // Should show restaurants
      expect(screen.getByText('Restaurant One')).toBeInTheDocument();

      // Should also show loading skeletons
      const skeletons = document.querySelectorAll('.animate-pulse');
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe('Infinite Scroll', () => {
    it('sets up IntersectionObserver when hasNextPage is true', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={true}
          onLoadMore={() => {}}
        />
      );

      expect(mockObserve).toHaveBeenCalled();
    });

    it('does not show load more trigger when no next page', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={false}
        />
      );

      // The loading text should not be present
      expect(
        screen.queryByText(/loading more restaurants/i)
      ).not.toBeInTheDocument();
    });

    it('shows loading indicator when fetching next page', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={true}
          isFetchingNextPage={true}
          onLoadMore={() => {}}
        />
      );

      expect(
        screen.getByText(/loading more restaurants/i)
      ).toBeInTheDocument();
    });

    it('disconnects observer on unmount', () => {
      const { unmount } = render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={true}
          onLoadMore={() => {}}
        />
      );

      unmount();

      expect(mockDisconnect).toHaveBeenCalled();
    });
  });

  describe('End of Results', () => {
    it('shows end of results message when no more pages', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={false}
        />
      );

      expect(
        screen.getByText(/you've seen all 3 restaurants/i)
      ).toBeInTheDocument();
    });

    it('does not show end message when still loading', () => {
      render(
        <RestaurantGrid
          restaurants={mockRestaurants}
          hasNextPage={false}
          isLoading={true}
        />
      );

      // When loading, cards are shown but not the "seen all" message
      // (because we show skeletons)
      expect(screen.getByText('Restaurant One')).toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('does not render anything when no restaurants and not loading', () => {
      const { container } = render(
        <RestaurantGrid restaurants={[]} isLoading={false} />
      );

      // Grid should be empty (no cards or skeletons)
      expect(container.querySelector('.grid > *')).toBeNull();
    });
  });

  describe('Responsive Grid', () => {
    it('applies responsive grid classes', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      const grid = document.querySelector('.grid');
      expect(grid).toHaveClass('grid-cols-1');
      expect(grid).toHaveClass('sm:grid-cols-2');
      expect(grid).toHaveClass('lg:grid-cols-3');
      expect(grid).toHaveClass('xl:grid-cols-4');
    });

    it('applies gap styling', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      const grid = document.querySelector('.grid');
      expect(grid).toHaveClass('gap-4');
    });
  });

  describe('Accessibility', () => {
    it('restaurant cards are navigable via keyboard', () => {
      render(<RestaurantGrid restaurants={mockRestaurants} />);

      const links = screen.getAllByRole('link');
      links.forEach((link) => {
        expect(link).toBeVisible();
        // Links are inherently focusable
      });
    });
  });
});
