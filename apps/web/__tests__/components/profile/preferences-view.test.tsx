import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PreferencesView } from '@/components/profile/preferences-view';
import type { UserPreferences } from '@/lib/types/user';

describe('PreferencesView', () => {
  const mockPreferences: UserPreferences = {
    cuisine: ['Italian', 'Japanese'],
    priceRange: 2,
    notifications: {
      email: true,
      sms: false,
      push: true,
    },
  };

  const mockOnEdit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render the component title', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      expect(screen.getByText('Dining Preferences')).toBeInTheDocument();
    });

    it('should display selected cuisines as badges', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      expect(screen.getByText('Italian')).toBeInTheDocument();
      expect(screen.getByText('Japanese')).toBeInTheDocument();
    });

    it('should show "No cuisines selected" when cuisine array is empty', () => {
      const prefsWithNoCuisine = { ...mockPreferences, cuisine: [] };
      render(<PreferencesView preferences={prefsWithNoCuisine} onEdit={mockOnEdit} />);

      expect(screen.getByText('No cuisines selected')).toBeInTheDocument();
    });

    it('should display price range with $ symbols', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      expect(screen.getByText('$$')).toBeInTheDocument();
      expect(screen.getByText('(Moderate)')).toBeInTheDocument();
    });

    it('should display all price range levels correctly', () => {
      const priceRanges: Array<{ priceRange: 1 | 2 | 3 | 4; symbol: string; label: string }> = [
        { priceRange: 1, symbol: '$', label: 'Budget-friendly' },
        { priceRange: 2, symbol: '$$', label: 'Moderate' },
        { priceRange: 3, symbol: '$$$', label: 'Upscale' },
        { priceRange: 4, symbol: '$$$$', label: 'Fine dining' },
      ];

      for (const { priceRange, symbol, label } of priceRanges) {
        const prefs = { ...mockPreferences, priceRange };
        const { unmount } = render(<PreferencesView preferences={prefs} onEdit={mockOnEdit} />);

        expect(screen.getByText(symbol)).toBeInTheDocument();
        expect(screen.getByText(`(${label})`)).toBeInTheDocument();

        unmount();
      }
    });

    it('should display notification preferences with correct status', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      // Email is enabled
      const emailNotification = screen.getByText('Email notifications')
        .closest('div')
        ?.querySelector('span:last-child');
      expect(emailNotification).toHaveTextContent('Enabled');

      // SMS is disabled
      const smsNotification = screen.getByText('SMS notifications')
        .closest('div')
        ?.querySelector('span:last-child');
      expect(smsNotification).toHaveTextContent('Disabled');

      // Push is enabled
      const pushNotification = screen.getByText('Push notifications')
        .closest('div')
        ?.querySelector('span:last-child');
      expect(pushNotification).toHaveTextContent('Enabled');
    });

    it('should render Edit Preferences button', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      expect(screen.getByRole('button', { name: /edit preferences/i })).toBeInTheDocument();
    });
  });

  describe('interactions', () => {
    it('should call onEdit when Edit Preferences button is clicked', async () => {
      const user = userEvent.setup();
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      await user.click(screen.getByRole('button', { name: /edit preferences/i }));

      expect(mockOnEdit).toHaveBeenCalledTimes(1);
    });
  });

  describe('accessibility', () => {
    it('should have a list role for cuisines', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      expect(screen.getByRole('list', { name: /selected cuisines/i })).toBeInTheDocument();
    });

    it('should have list item roles for each cuisine', () => {
      render(<PreferencesView preferences={mockPreferences} onEdit={mockOnEdit} />);

      const listItems = screen.getAllByRole('listitem');
      expect(listItems).toHaveLength(2);
    });
  });
});
