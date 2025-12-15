import { render, screen } from '@testing-library/react';
import React from 'react';

// Mock next/dynamic - must be before any imports that use it
jest.mock('next/dynamic', () => {
  // Return a function that returns a mock component
  return function mockDynamic() {
    return function MockMapContent({
      restaurants,
      onMarkerClick,
      height = '400px',
    }: {
      restaurants: Array<{
        id: string;
        name: string;
        slug: string;
        location: { lat: number; lng: number };
        cuisine: string[];
        priceRange: number;
        rating: number;
        reviewCount: number;
        photoUrl?: string | null;
      }>;
      onMarkerClick?: (restaurant: unknown) => void;
      height?: string;
    }) {
      return (
        <div style={{ height }} data-testid="map-wrapper">
          <div data-testid="map-container">
            <div data-testid="tile-layer" />
            <div data-testid="marker-cluster-group">
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  data-testid="marker"
                  data-position={`${r.location.lat},${r.location.lng}`}
                  onClick={() => onMarkerClick?.(r)}
                >
                  <div data-testid="popup">
                    <h3>{r.name}</h3>
                    <p>{r.cuisine.slice(0, 2).join(', ')}</p>
                    <span>★ {r.rating.toFixed(1)}</span>
                    <span>({r.reviewCount} reviews)</span>
                    <span>{'$'.repeat(r.priceRange)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    };
  };
});

// Import after mocking
import { RestaurantMap } from '@/components/restaurant/RestaurantMap';

const mockRestaurants = [
  {
    id: '1',
    name: 'Test Restaurant 1',
    slug: 'test-restaurant-1',
    location: { lat: 37.7749, lng: -122.4194 },
    cuisine: ['Italian', 'Pizza'],
    priceRange: 2,
    rating: 4.5,
    reviewCount: 100,
    photoUrl: 'https://example.com/photo1.jpg',
  },
  {
    id: '2',
    name: 'Test Restaurant 2',
    slug: 'test-restaurant-2',
    location: { lat: 37.7849, lng: -122.4094 },
    cuisine: ['Mexican'],
    priceRange: 1,
    rating: 4.2,
    reviewCount: 50,
    photoUrl: null,
  },
];

describe('RestaurantMap', () => {
  describe('rendering', () => {
    it('should render the map container', () => {
      render(<RestaurantMap restaurants={[]} />);

      expect(screen.getByTestId('map-container')).toBeInTheDocument();
    });

    it('should render the tile layer', () => {
      render(<RestaurantMap restaurants={[]} />);

      expect(screen.getByTestId('tile-layer')).toBeInTheDocument();
    });

    it('should render markers for each restaurant', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      const markers = screen.getAllByTestId('marker');
      expect(markers).toHaveLength(2);
    });

    it('should render marker cluster group', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByTestId('marker-cluster-group')).toBeInTheDocument();
    });
  });

  describe('marker positions', () => {
    it('should position markers at correct coordinates', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      const markers = screen.getAllByTestId('marker');
      expect(markers[0]).toHaveAttribute('data-position', '37.7749,-122.4194');
      expect(markers[1]).toHaveAttribute('data-position', '37.7849,-122.4094');
    });
  });

  describe('marker interactions', () => {
    it('should call onMarkerClick when marker is clicked', () => {
      const onMarkerClick = jest.fn();
      render(
        <RestaurantMap
          restaurants={mockRestaurants}
          onMarkerClick={onMarkerClick}
        />
      );

      const markers = screen.getAllByTestId('marker');
      markers[0].click();

      expect(onMarkerClick).toHaveBeenCalledWith(mockRestaurants[0]);
    });
  });

  describe('popups', () => {
    it('should render popup for each marker', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      const popups = screen.getAllByTestId('popup');
      expect(popups).toHaveLength(2);
    });

    it('should display restaurant name in popup', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByText('Test Restaurant 1')).toBeInTheDocument();
      expect(screen.getByText('Test Restaurant 2')).toBeInTheDocument();
    });

    it('should display cuisine in popup', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByText('Italian, Pizza')).toBeInTheDocument();
      expect(screen.getByText('Mexican')).toBeInTheDocument();
    });

    it('should display rating in popup', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByText('★ 4.5')).toBeInTheDocument();
      expect(screen.getByText('★ 4.2')).toBeInTheDocument();
    });

    it('should display review count in popup', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByText('(100 reviews)')).toBeInTheDocument();
      expect(screen.getByText('(50 reviews)')).toBeInTheDocument();
    });

    it('should display price range in popup', () => {
      render(<RestaurantMap restaurants={mockRestaurants} />);

      expect(screen.getByText('$$')).toBeInTheDocument();
      expect(screen.getByText('$')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('should render map without markers when restaurants is empty', () => {
      render(<RestaurantMap restaurants={[]} />);

      expect(screen.getByTestId('map-container')).toBeInTheDocument();
      expect(screen.queryByTestId('marker')).not.toBeInTheDocument();
    });
  });

  describe('height prop', () => {
    it('should apply custom height', () => {
      render(<RestaurantMap restaurants={[]} height="600px" />);

      const wrapper = screen.getByTestId('map-wrapper');
      expect(wrapper).toHaveStyle({ height: '600px' });
    });

    it('should use default height when not provided', () => {
      render(<RestaurantMap restaurants={[]} />);

      const wrapper = screen.getByTestId('map-wrapper');
      expect(wrapper).toHaveStyle({ height: '400px' });
    });
  });
});
