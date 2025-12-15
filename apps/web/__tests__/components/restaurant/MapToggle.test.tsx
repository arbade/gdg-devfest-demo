import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MapToggle } from '@/components/restaurant/MapToggle';

describe('MapToggle', () => {
  describe('rendering', () => {
    it('should render list and map buttons', () => {
      render(<MapToggle mode="list" onModeChange={jest.fn()} />);

      expect(screen.getByRole('radio', { name: /list view/i })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /map view/i })).toBeInTheDocument();
    });

    it('should indicate list view is active when mode is list', () => {
      render(<MapToggle mode="list" onModeChange={jest.fn()} />);

      const listButton = screen.getByRole('radio', { name: /list view/i });
      expect(listButton).toHaveAttribute('aria-checked', 'true');

      const mapButton = screen.getByRole('radio', { name: /map view/i });
      expect(mapButton).toHaveAttribute('aria-checked', 'false');
    });

    it('should indicate map view is active when mode is map', () => {
      render(<MapToggle mode="map" onModeChange={jest.fn()} />);

      const listButton = screen.getByRole('radio', { name: /list view/i });
      expect(listButton).toHaveAttribute('aria-checked', 'false');

      const mapButton = screen.getByRole('radio', { name: /map view/i });
      expect(mapButton).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('interactions', () => {
    it('should call onModeChange with "map" when map button clicked', async () => {
      const user = userEvent.setup();
      const onModeChange = jest.fn();
      render(<MapToggle mode="list" onModeChange={onModeChange} />);

      await user.click(screen.getByRole('radio', { name: /map view/i }));

      expect(onModeChange).toHaveBeenCalledWith('map');
    });

    it('should call onModeChange with "list" when list button clicked', async () => {
      const user = userEvent.setup();
      const onModeChange = jest.fn();
      render(<MapToggle mode="map" onModeChange={onModeChange} />);

      await user.click(screen.getByRole('radio', { name: /list view/i }));

      expect(onModeChange).toHaveBeenCalledWith('list');
    });
  });

  describe('disabled state', () => {
    it('should disable both buttons when disabled is true', () => {
      render(<MapToggle mode="list" onModeChange={jest.fn()} disabled />);

      expect(screen.getByRole('radio', { name: /list view/i })).toBeDisabled();
      expect(screen.getByRole('radio', { name: /map view/i })).toBeDisabled();
    });

    it('should not call onModeChange when disabled', async () => {
      const user = userEvent.setup();
      const onModeChange = jest.fn();
      render(<MapToggle mode="list" onModeChange={onModeChange} disabled />);

      await user.click(screen.getByRole('radio', { name: /map view/i }));

      expect(onModeChange).not.toHaveBeenCalled();
    });
  });

  describe('accessibility', () => {
    it('should have radiogroup role', () => {
      render(<MapToggle mode="list" onModeChange={jest.fn()} />);

      expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    });

    it('should have accessible label', () => {
      render(<MapToggle mode="list" onModeChange={jest.fn()} />);

      expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-label', 'View mode');
    });
  });

  describe('styling', () => {
    it('should apply custom className', () => {
      const { container } = render(
        <MapToggle mode="list" onModeChange={jest.fn()} className="custom-class" />
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });
  });
});
