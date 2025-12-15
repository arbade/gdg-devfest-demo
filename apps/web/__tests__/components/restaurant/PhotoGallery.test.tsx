import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PhotoGallery } from '@/components/restaurant/PhotoGallery';

// Mock Next.js Image component
jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({
    src,
    alt,
    onLoad,
    ...props
  }: {
    src: string;
    alt: string;
    onLoad?: () => void;
    [key: string]: unknown;
  }) {
    return (
      <img
        src={src}
        alt={alt}
        data-testid="next-image"
        {...props}
        onLoad={onLoad}
      />
    );
  },
}));

// Mock PhotoLightbox to simplify gallery tests
jest.mock('@/components/restaurant/PhotoLightbox', () => ({
  PhotoLightbox: ({ isOpen, onClose, initialIndex, photos }: {
    isOpen: boolean;
    onClose: () => void;
    initialIndex: number;
    photos: string[];
  }) =>
    isOpen ? (
      <div data-testid="mock-lightbox" role="dialog">
        <span data-testid="lightbox-index">{initialIndex + 1} of {photos.length}</span>
        <button onClick={onClose} aria-label="Close gallery">Close</button>
      </div>
    ) : null,
}));

describe('PhotoGallery', () => {
  const mockPhotos = [
    'https://example.com/photo1.jpg',
    'https://example.com/photo2.jpg',
    'https://example.com/photo3.jpg',
    'https://example.com/photo4.jpg',
    'https://example.com/photo5.jpg',
  ];

  const manyPhotos = [
    ...mockPhotos,
    'https://example.com/photo6.jpg',
    'https://example.com/photo7.jpg',
    'https://example.com/photo8.jpg',
  ];

  describe('AC1: Photo Grid Display', () => {
    describe('rendering with photos', () => {
      it('should render photo grid with hero and thumbnails', () => {
        render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

        const images = screen.getAllByTestId('next-image');
        expect(images).toHaveLength(5); // 1 hero + 4 thumbnails
      });

      it('should render primary photo prominently (first position)', () => {
        render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

        const images = screen.getAllByTestId('next-image');
        expect(images[0]).toHaveAttribute('alt', 'Test Restaurant - Main photo');
      });

      it('should render additional photos as thumbnails', () => {
        render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

        const images = screen.getAllByTestId('next-image');
        expect(images[1]).toHaveAttribute('alt', 'Test Restaurant - Photo 2');
        expect(images[2]).toHaveAttribute('alt', 'Test Restaurant - Photo 3');
        expect(images[3]).toHaveAttribute('alt', 'Test Restaurant - Photo 4');
        expect(images[4]).toHaveAttribute('alt', 'Test Restaurant - Photo 5');
      });

      it('should make photos clickable', () => {
        render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

        const buttons = screen.getAllByRole('button');
        expect(buttons.length).toBeGreaterThanOrEqual(5);
      });
    });

    describe('View all X photos button (more than 5 photos)', () => {
      it('should show "+X more" overlay when more than 5 photos', () => {
        render(<PhotoGallery photos={manyPhotos} restaurantName="Test Restaurant" />);

        expect(screen.getByText('+3 more')).toBeInTheDocument();
      });

      it('should NOT show "+X more" overlay when exactly 5 photos', () => {
        render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

        expect(screen.queryByText(/\+\d+ more/)).not.toBeInTheDocument();
      });

      it('should NOT show "+X more" overlay when less than 5 photos', () => {
        render(
          <PhotoGallery
            photos={mockPhotos.slice(0, 3)}
            restaurantName="Test Restaurant"
          />
        );

        expect(screen.queryByText(/\+\d+ more/)).not.toBeInTheDocument();
      });
    });

    describe('single photo display', () => {
      it('should render single photo without grid layout', () => {
        render(
          <PhotoGallery photos={[mockPhotos[0]]} restaurantName="Test Restaurant" />
        );

        const images = screen.getAllByTestId('next-image');
        expect(images).toHaveLength(1);
      });
    });

    describe('2-4 photo edge cases', () => {
      it('should render 2 photos correctly (hero + 1 thumbnail)', () => {
        render(
          <PhotoGallery photos={mockPhotos.slice(0, 2)} restaurantName="Test Restaurant" />
        );

        const images = screen.getAllByTestId('next-image');
        expect(images).toHaveLength(2);
        expect(images[0]).toHaveAttribute('alt', 'Test Restaurant - Main photo');
        expect(images[1]).toHaveAttribute('alt', 'Test Restaurant - Photo 2');
      });

      it('should render 3 photos correctly (hero + 2 thumbnails)', () => {
        render(
          <PhotoGallery photos={mockPhotos.slice(0, 3)} restaurantName="Test Restaurant" />
        );

        const images = screen.getAllByTestId('next-image');
        expect(images).toHaveLength(3);
      });

      it('should render 4 photos correctly (hero + 3 thumbnails)', () => {
        render(
          <PhotoGallery photos={mockPhotos.slice(0, 4)} restaurantName="Test Restaurant" />
        );

        const images = screen.getAllByTestId('next-image');
        expect(images).toHaveLength(4);
        // No "+X more" overlay should appear
        expect(screen.queryByText(/\+\d+ more/)).not.toBeInTheDocument();
      });

      it('should open lightbox with correct index for 2-photo gallery', async () => {
        const user = userEvent.setup();
        render(
          <PhotoGallery photos={mockPhotos.slice(0, 2)} restaurantName="Test Restaurant" />
        );

        const photoButtons = screen.getAllByRole('button');
        await user.click(photoButtons[1]); // Click second photo

        expect(screen.getByTestId('lightbox-index')).toHaveTextContent('2 of 2');
      });
    });
  });

  describe('AC2: Fullscreen Gallery Open', () => {
    it('should open lightbox when photo is clicked', async () => {
      const user = userEvent.setup();
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const photoButtons = screen.getAllByRole('button');
      await user.click(photoButtons[0]);

      expect(screen.getByTestId('mock-lightbox')).toBeInTheDocument();
    });

    it('should open lightbox with clicked photo index', async () => {
      const user = userEvent.setup();
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const photoButtons = screen.getAllByRole('button');
      await user.click(photoButtons[2]); // Click third photo

      expect(screen.getByTestId('lightbox-index')).toHaveTextContent('3 of 5');
    });

    it('should open lightbox with first photo when hero is clicked', async () => {
      const user = userEvent.setup();
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const photoButtons = screen.getAllByRole('button');
      await user.click(photoButtons[0]); // Click hero photo

      expect(screen.getByTestId('lightbox-index')).toHaveTextContent('1 of 5');
    });
  });

  describe('AC6: Empty State', () => {
    it('should show "No photos available" placeholder when no photos', () => {
      render(<PhotoGallery photos={[]} restaurantName="Test Restaurant" />);

      expect(screen.getByText('No photos available')).toBeInTheDocument();
    });

    it('should NOT open lightbox when empty state placeholder is clicked', () => {
      render(<PhotoGallery photos={[]} restaurantName="Test Restaurant" />);

      // Empty state should not have clickable buttons
      const buttons = screen.queryAllByRole('button');
      expect(buttons).toHaveLength(0);
    });

    it('should have proper aria label for empty state', () => {
      render(<PhotoGallery photos={[]} restaurantName="Test Restaurant" />);

      expect(screen.getByRole('img')).toHaveAttribute(
        'aria-label',
        'No photos available'
      );
    });
  });

  describe('accessibility', () => {
    it('should have proper alt text for all images', () => {
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const images = screen.getAllByTestId('next-image');
      images.forEach((img, idx) => {
        expect(img).toHaveAttribute('alt');
        expect(img.getAttribute('alt')).toContain('Test Restaurant');
      });
    });

    it('should have aria-labels on all photo buttons', () => {
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach((button) => {
        expect(button).toHaveAttribute('aria-label');
      });
    });

    it('should have focusable photo buttons', () => {
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      const buttons = screen.getAllByRole('button');
      buttons.forEach((button) => {
        expect(button).not.toHaveAttribute('tabindex', '-1');
      });
    });
  });

  describe('lightbox close behavior', () => {
    it('should close lightbox when close button is clicked', async () => {
      const user = userEvent.setup();
      render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);

      // Open lightbox
      const photoButtons = screen.getAllByRole('button');
      await user.click(photoButtons[0]);

      expect(screen.getByTestId('mock-lightbox')).toBeInTheDocument();

      // Close lightbox
      await user.click(screen.getByLabelText('Close gallery'));

      await waitFor(() => {
        expect(screen.queryByTestId('mock-lightbox')).not.toBeInTheDocument();
      });
    });
  });
});
