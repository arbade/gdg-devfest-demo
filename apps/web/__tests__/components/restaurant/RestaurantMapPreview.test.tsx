import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RestaurantMapPreview } from '@/components/restaurant/RestaurantMapPreview';

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    return <img src={src} alt={alt} data-testid="next-image" />;
  },
}));

// Mock next/link
jest.mock('next/link', () => ({
  __esModule: true,
  default: function MockLink({
    children,
    href,
    onClick,
  }: {
    children: React.ReactNode;
    href: string;
    onClick?: () => void;
  }) {
    return (
      <a href={href} onClick={onClick}>
        {children}
      </a>
    );
  },
}));

const mockRestaurant = {
  id: '1',
  name: 'Test Restaurant',
  slug: 'test-restaurant',
  location: { lat: 37.7749, lng: -122.4194 },
  cuisine: ['Italian', 'Pizza', 'Pasta'],
  priceRange: 3,
  rating: 4.5,
  reviewCount: 100,
  photoUrl: 'https://example.com/photo.jpg',
};

describe('RestaurantMapPreview', () => {
  describe('rendering', () => {
    it('should render the preview card', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByTestId('restaurant-map-preview')).toBeInTheDocument();
    });

    it('should display restaurant name', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByText('Test Restaurant')).toBeInTheDocument();
    });

    it('should display cuisine types', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByText('Italian • Pizza • Pasta')).toBeInTheDocument();
    });

    it('should display rating', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByText('4.5')).toBeInTheDocument();
    });

    it('should display review count', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByText('(100)')).toBeInTheDocument();
    });

    it('should display price range', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      // Price range 3 = $$$
      expect(screen.getByText('$$$')).toBeInTheDocument();
    });

    it('should display photo when available', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      const image = screen.getByTestId('next-image');
      expect(image).toHaveAttribute('src', 'https://example.com/photo.jpg');
      expect(image).toHaveAttribute('alt', 'Test Restaurant');
    });

    it('should display placeholder when no photo', () => {
      const restaurantNoPhoto = { ...mockRestaurant, photoUrl: null };
      render(<RestaurantMapPreview restaurant={restaurantNoPhoto} />);

      expect(screen.queryByTestId('next-image')).not.toBeInTheDocument();
    });
  });

  describe('distance display', () => {
    it('should display distance in km when >= 1km', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} distance={2.5} />);

      expect(screen.getByText('2.5km')).toBeInTheDocument();
    });

    it('should display distance in meters when < 1km', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} distance={0.5} />);

      expect(screen.getByText('500m')).toBeInTheDocument();
    });

    it('should not display distance when not provided', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.queryByText(/km|m$/)).not.toBeInTheDocument();
    });
  });

  describe('close button', () => {
    it('should render close button', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByLabelText('Close preview')).toBeInTheDocument();
    });

    it('should call onClose when close button clicked', async () => {
      const user = userEvent.setup();
      const onClose = jest.fn();
      render(<RestaurantMapPreview restaurant={mockRestaurant} onClose={onClose} />);

      await user.click(screen.getByLabelText('Close preview'));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('view details button', () => {
    it('should render View Details button', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      expect(screen.getByRole('button', { name: /view details/i })).toBeInTheDocument();
    });

    it('should link to restaurant detail page', () => {
      render(<RestaurantMapPreview restaurant={mockRestaurant} />);

      const link = screen.getByRole('link');
      expect(link).toHaveAttribute('href', '/restaurants/test-restaurant');
    });

    it('should call onViewDetails when clicked', async () => {
      const user = userEvent.setup();
      const onViewDetails = jest.fn();
      render(
        <RestaurantMapPreview
          restaurant={mockRestaurant}
          onViewDetails={onViewDetails}
        />
      );

      await user.click(screen.getByRole('button', { name: /view details/i }));

      expect(onViewDetails).toHaveBeenCalledTimes(1);
    });
  });

  describe('variants', () => {
    it('should render popup variant by default', () => {
      const { container } = render(
        <RestaurantMapPreview restaurant={mockRestaurant} />
      );

      const card = container.querySelector('[data-testid="restaurant-map-preview"]');
      expect(card).not.toHaveClass('fixed');
    });

    it('should render bottom-sheet variant with fixed positioning', () => {
      const { container } = render(
        <RestaurantMapPreview restaurant={mockRestaurant} variant="bottom-sheet" />
      );

      const card = container.querySelector('[data-testid="restaurant-map-preview"]');
      expect(card).toHaveClass('fixed');
    });
  });
});
