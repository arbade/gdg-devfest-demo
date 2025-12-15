import { render, screen } from '@testing-library/react';
import { PasswordStrengthMeter } from '@/components/auth/password-strength-meter';

// Mock zxcvbn
jest.mock('zxcvbn', () => ({
  __esModule: true,
  default: (password: string) => {
    // Simple mock implementation
    if (!password) return { score: 0 };
    if (password.length < 6) return { score: 0 };
    if (password.length < 8) return { score: 1 };
    if (password.length < 10) return { score: 2 };
    if (password.length < 12) return { score: 3 };
    return { score: 4 };
  },
}));

describe('PasswordStrengthMeter', () => {
  describe('rendering', () => {
    it('should not render when password is empty', () => {
      const { container } = render(<PasswordStrengthMeter password="" />);
      expect(container.firstChild).toBeNull();
    });

    it('should render when password is provided', () => {
      render(<PasswordStrengthMeter password="Test" />);
      expect(screen.getByText('Password strength')).toBeInTheDocument();
    });
  });

  describe('strength indicator', () => {
    it('should show "Very Weak" for very short passwords', () => {
      render(<PasswordStrengthMeter password="ab" />);
      expect(screen.getByText('Very Weak')).toBeInTheDocument();
    });

    it('should show "Weak" for short passwords', () => {
      render(<PasswordStrengthMeter password="abcdefg" />);
      expect(screen.getByText('Weak')).toBeInTheDocument();
    });

    it('should show "Fair" for medium passwords', () => {
      render(<PasswordStrengthMeter password="abcdefghi" />);
      expect(screen.getByText('Fair')).toBeInTheDocument();
    });

    it('should show "Good" for longer passwords', () => {
      render(<PasswordStrengthMeter password="abcdefghijk" />);
      expect(screen.getByText('Good')).toBeInTheDocument();
    });

    it('should show "Strong" for strong passwords', () => {
      render(<PasswordStrengthMeter password="abcdefghijklm" />);
      expect(screen.getByText('Strong')).toBeInTheDocument();
    });
  });

  describe('requirements checklist', () => {
    it('should display all requirements', () => {
      render(<PasswordStrengthMeter password="test" />);
      expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
      expect(screen.getByText('One uppercase letter')).toBeInTheDocument();
      expect(screen.getByText('One lowercase letter')).toBeInTheDocument();
      expect(screen.getByText('One number')).toBeInTheDocument();
    });

    it('should show lowercase requirement as met when password has lowercase', () => {
      render(<PasswordStrengthMeter password="test" />);
      const lowercaseItem = screen.getByText('One lowercase letter').closest('li');
      expect(lowercaseItem).toHaveTextContent('(met)');
    });

    it('should show uppercase requirement as not met when password has no uppercase', () => {
      render(<PasswordStrengthMeter password="test" />);
      const uppercaseItem = screen.getByText('One uppercase letter').closest('li');
      expect(uppercaseItem).toHaveTextContent('(not met)');
    });

    it('should show number requirement as met when password has numbers', () => {
      render(<PasswordStrengthMeter password="test123" />);
      const numberItem = screen.getByText('One number').closest('li');
      expect(numberItem).toHaveTextContent('(met)');
    });

    it('should show all requirements as met for valid password', () => {
      render(<PasswordStrengthMeter password="Password123" />);

      const lengthItem = screen.getByText('At least 8 characters').closest('li');
      const uppercaseItem = screen.getByText('One uppercase letter').closest('li');
      const lowercaseItem = screen.getByText('One lowercase letter').closest('li');
      const numberItem = screen.getByText('One number').closest('li');

      expect(lengthItem).toHaveTextContent('(met)');
      expect(uppercaseItem).toHaveTextContent('(met)');
      expect(lowercaseItem).toHaveTextContent('(met)');
      expect(numberItem).toHaveTextContent('(met)');
    });
  });

  describe('accessibility', () => {
    it('should have progressbar role on strength bar', () => {
      render(<PasswordStrengthMeter password="test" />);
      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toBeInTheDocument();
    });

    it('should have aria-label on strength bar', () => {
      render(<PasswordStrengthMeter password="test" />);
      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toHaveAttribute('aria-label', expect.stringContaining('Password strength'));
    });

    it('should have aria-live on container', () => {
      const { container } = render(<PasswordStrengthMeter password="test" />);
      const liveRegion = container.querySelector('[aria-live="polite"]');
      expect(liveRegion).toBeInTheDocument();
    });

    it('should have labeled requirements list', () => {
      render(<PasswordStrengthMeter password="test" />);
      const list = screen.getByRole('list', { name: 'Password requirements' });
      expect(list).toBeInTheDocument();
    });
  });
});
