import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AccountCreationPrompt,
  resetAccountPromptDismissed,
} from '@/components/booking/account-creation-prompt';

// Mock window.location
const mockLocationHref = jest.fn();
Object.defineProperty(window, 'location', {
  value: {
    href: '',
    set href(url: string) {
      mockLocationHref(url);
    },
    get href() {
      return '';
    },
  },
  writable: true,
});

describe('AccountCreationPrompt', () => {
  const defaultProps = {
    email: 'guest@example.com',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    resetAccountPromptDismissed();
  });

  describe('rendering', () => {
    it('should render the component when visible', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByRole('heading', { name: /create an account/i })).toBeInTheDocument();
    });

    it('should render create account button', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByTestId('create-account-button')).toBeInTheDocument();
    });

    it('should render no thanks button', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByTestId('dismiss-prompt-button')).toBeInTheDocument();
    });

    it('should show pre-filled email message', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByText(/guest@example.com/)).toBeInTheDocument();
      expect(screen.getByText(/will be pre-filled/i)).toBeInTheDocument();
    });

    it('should not render when visible is false', () => {
      render(<AccountCreationPrompt {...defaultProps} visible={false} />);

      expect(screen.queryByRole('heading', { name: /create an account/i })).not.toBeInTheDocument();
    });

    it('should have proper accessibility role', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByRole('complementary', { name: /account creation suggestion/i })).toBeInTheDocument();
    });
  });

  describe('personalization', () => {
    it('should show personalized message with guest name', () => {
      render(<AccountCreationPrompt {...defaultProps} guestName="John" />);

      expect(screen.getByText(/hi john/i)).toBeInTheDocument();
    });

    it('should show generic message without guest name', () => {
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.queryByText(/hi /i)).not.toBeInTheDocument();
      expect(screen.getByText(/create an account to easily manage/i)).toBeInTheDocument();
    });
  });

  describe('create account action (AC7)', () => {
    it('should redirect to registration with pre-filled email', async () => {
      const user = userEvent.setup();
      render(<AccountCreationPrompt {...defaultProps} />);

      await user.click(screen.getByTestId('create-account-button'));

      expect(mockLocationHref).toHaveBeenCalledWith('/register?email=guest%40example.com');
    });

    it('should use custom registration URL', async () => {
      const user = userEvent.setup();
      render(
        <AccountCreationPrompt
          {...defaultProps}
          registrationUrl="/auth/signup"
        />
      );

      await user.click(screen.getByTestId('create-account-button'));

      expect(mockLocationHref).toHaveBeenCalledWith('/auth/signup?email=guest%40example.com');
    });

    it('should call onCreateAccount callback', async () => {
      const user = userEvent.setup();
      const mockOnCreateAccount = jest.fn();
      render(
        <AccountCreationPrompt
          {...defaultProps}
          onCreateAccount={mockOnCreateAccount}
        />
      );

      await user.click(screen.getByTestId('create-account-button'));

      expect(mockOnCreateAccount).toHaveBeenCalledTimes(1);
    });
  });

  describe('dismiss action (AC7)', () => {
    it('should hide prompt when no thanks is clicked', async () => {
      const user = userEvent.setup();
      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.getByRole('heading', { name: /create an account/i })).toBeInTheDocument();

      await user.click(screen.getByTestId('dismiss-prompt-button'));

      expect(screen.queryByRole('heading', { name: /create an account/i })).not.toBeInTheDocument();
    });

    it('should save dismissed preference to localStorage', async () => {
      const user = userEvent.setup();
      render(<AccountCreationPrompt {...defaultProps} />);

      await user.click(screen.getByTestId('dismiss-prompt-button'));

      expect(localStorage.getItem('guest-account-prompt-dismissed')).toBe('true');
    });

    it('should call onDismiss callback', async () => {
      const user = userEvent.setup();
      const mockOnDismiss = jest.fn();
      render(
        <AccountCreationPrompt {...defaultProps} onDismiss={mockOnDismiss} />
      );

      await user.click(screen.getByTestId('dismiss-prompt-button'));

      expect(mockOnDismiss).toHaveBeenCalledTimes(1);
    });

    it('should not show prompt if previously dismissed', () => {
      localStorage.setItem('guest-account-prompt-dismissed', 'true');

      render(<AccountCreationPrompt {...defaultProps} />);

      expect(screen.queryByRole('heading', { name: /create an account/i })).not.toBeInTheDocument();
    });
  });

  describe('analytics tracking (AC7)', () => {
    it('should dispatch analytics event on prompt shown', () => {
      const analyticsListener = jest.fn();
      window.addEventListener('analytics', analyticsListener);

      render(<AccountCreationPrompt {...defaultProps} />);

      expect(analyticsListener).toHaveBeenCalled();
      const event = analyticsListener.mock.calls[0][0] as CustomEvent;
      expect(event.detail.eventName).toBe('guest_account_prompt_shown');

      window.removeEventListener('analytics', analyticsListener);
    });

    it('should dispatch analytics event on create account click', async () => {
      const user = userEvent.setup();
      const analyticsListener = jest.fn();
      window.addEventListener('analytics', analyticsListener);

      render(<AccountCreationPrompt {...defaultProps} />);
      analyticsListener.mockClear(); // Clear the "shown" event

      await user.click(screen.getByTestId('create-account-button'));

      const acceptedEvent = analyticsListener.mock.calls.find(
        (call) => (call[0] as CustomEvent).detail.eventName === 'guest_account_prompt_accepted'
      );
      expect(acceptedEvent).toBeDefined();

      window.removeEventListener('analytics', analyticsListener);
    });

    it('should dispatch analytics event on dismiss click', async () => {
      const user = userEvent.setup();
      const analyticsListener = jest.fn();
      window.addEventListener('analytics', analyticsListener);

      render(<AccountCreationPrompt {...defaultProps} />);
      analyticsListener.mockClear(); // Clear the "shown" event

      await user.click(screen.getByTestId('dismiss-prompt-button'));

      const dismissedEvent = analyticsListener.mock.calls.find(
        (call) => (call[0] as CustomEvent).detail.eventName === 'guest_account_prompt_dismissed'
      );
      expect(dismissedEvent).toBeDefined();

      window.removeEventListener('analytics', analyticsListener);
    });

    it('should mask email in analytics events', () => {
      const analyticsListener = jest.fn();
      window.addEventListener('analytics', analyticsListener);

      render(<AccountCreationPrompt {...defaultProps} />);

      const event = analyticsListener.mock.calls[0][0] as CustomEvent;
      expect(event.detail.data.email).toBe('g***@example.com');

      window.removeEventListener('analytics', analyticsListener);
    });
  });

  describe('resetAccountPromptDismissed', () => {
    it('should clear the dismissed preference', () => {
      localStorage.setItem('guest-account-prompt-dismissed', 'true');
      expect(localStorage.getItem('guest-account-prompt-dismissed')).toBe('true');

      resetAccountPromptDismissed();

      expect(localStorage.getItem('guest-account-prompt-dismissed')).toBeNull();
    });
  });
});
