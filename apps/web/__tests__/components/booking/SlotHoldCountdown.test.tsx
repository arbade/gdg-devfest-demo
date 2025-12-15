import { render, screen, act, waitFor } from '@testing-library/react';
import { SlotHoldCountdown, useSlotHold } from '@/components/booking/SlotHoldCountdown';

describe('SlotHoldCountdown (Story 4.4)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('rendering', () => {
    it('should display formatted time', () => {
      // 2 minutes from now
      const expiresAt = new Date(Date.now() + 2 * 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      expect(screen.getByRole('timer')).toHaveTextContent('2:00');
    });

    it('should display time in compact mode', () => {
      const expiresAt = new Date(Date.now() + 90 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} compact />);

      expect(screen.getByRole('timer')).toHaveTextContent('1:30');
    });

    it('should show progress bar by default', () => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should hide progress bar when showProgressBar is false', () => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} showProgressBar={false} />);

      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('should display "Slot held for" label in normal mode', () => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      expect(screen.getByText('Slot held for')).toBeInTheDocument();
    });
  });

  describe('countdown behavior', () => {
    it('should count down every second', async () => {
      const expiresAt = new Date(Date.now() + 65 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      expect(screen.getByRole('timer')).toHaveTextContent('1:05');

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(screen.getByRole('timer')).toHaveTextContent('1:04');
      });
    });

    it('should call onTick callback every second', () => {
      const onTick = jest.fn();
      const expiresAt = new Date(Date.now() + 10 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} onTick={onTick} />);

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      expect(onTick).toHaveBeenCalled();
    });

    it('should call onExpire when countdown reaches zero', async () => {
      const onExpire = jest.fn();
      const expiresAt = new Date(Date.now() + 2 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} onExpire={onExpire} />);

      act(() => {
        jest.advanceTimersByTime(3000);
      });

      await waitFor(() => {
        expect(onExpire).toHaveBeenCalledTimes(1);
      });
    });

    it('should show expired message after countdown ends', async () => {
      const expiresAt = new Date(Date.now() + 1 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      act(() => {
        jest.advanceTimersByTime(2000);
      });

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/expired/i);
      });
    });
  });

  describe('warning states', () => {
    it('should show warning message when under 60 seconds', async () => {
      const expiresAt = new Date(Date.now() + 55 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      await waitFor(() => {
        expect(screen.getByText(/complete your booking/i)).toBeInTheDocument();
      });
    });

    it('should show critical message when under 30 seconds', async () => {
      const expiresAt = new Date(Date.now() + 25 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/hurry/i);
      });
    });
  });

  describe('accessibility', () => {
    it('should have accessible timer role', () => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      const timer = screen.getByRole('timer');
      expect(timer).toHaveAttribute('aria-label');
      expect(timer).toHaveAttribute('aria-live', 'polite');
    });

    it('should have accessible progress bar', () => {
      const expiresAt = new Date(Date.now() + 60 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} totalDurationSeconds={180} />);

      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toHaveAttribute('aria-valuemin', '0');
      expect(progressbar).toHaveAttribute('aria-valuemax', '180');
      expect(progressbar).toHaveAttribute('aria-label');
    });

    it('should announce expiration as alert', async () => {
      const expiresAt = new Date(Date.now() + 1 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} />);

      act(() => {
        jest.advanceTimersByTime(2000);
      });

      await waitFor(() => {
        const alert = screen.getByRole('alert');
        expect(alert).toHaveAttribute('aria-live', 'assertive');
      });
    });
  });

  describe('progress bar', () => {
    it('should show correct progress percentage', () => {
      // 90 seconds remaining out of 180 = 50%
      const expiresAt = new Date(Date.now() + 90 * 1000).toISOString();

      render(<SlotHoldCountdown expiresAt={expiresAt} totalDurationSeconds={180} />);

      const progressbar = screen.getByRole('progressbar');
      expect(progressbar).toHaveAttribute('aria-valuenow', '90');
    });
  });
});

describe('useSlotHold hook', () => {
  // Helper component to test the hook
  function TestComponent({ initialExpiresAt }: { initialExpiresAt?: string }) {
    const { expiresAt, isHolding, startHold, releaseHold, handleExpire } =
      useSlotHold(initialExpiresAt);

    return (
      <div>
        <span data-testid="isHolding">{isHolding ? 'true' : 'false'}</span>
        <span data-testid="expiresAt">{expiresAt || 'null'}</span>
        <button onClick={() => startHold('2025-12-15T19:03:00.000Z')}>Start</button>
        <button onClick={releaseHold}>Release</button>
        <button onClick={handleExpire}>Expire</button>
      </div>
    );
  }

  it('should start with no hold when no initial value', () => {
    render(<TestComponent />);

    expect(screen.getByTestId('isHolding')).toHaveTextContent('false');
    expect(screen.getByTestId('expiresAt')).toHaveTextContent('null');
  });

  it('should start with hold when initial value provided', () => {
    render(<TestComponent initialExpiresAt="2025-12-15T19:03:00.000Z" />);

    expect(screen.getByTestId('isHolding')).toHaveTextContent('true');
    expect(screen.getByTestId('expiresAt')).toHaveTextContent('2025-12-15T19:03:00.000Z');
  });

  it('should start a hold', async () => {
    render(<TestComponent />);

    await act(async () => {
      screen.getByText('Start').click();
    });

    expect(screen.getByTestId('isHolding')).toHaveTextContent('true');
    expect(screen.getByTestId('expiresAt')).toHaveTextContent('2025-12-15T19:03:00.000Z');
  });

  it('should release a hold', async () => {
    render(<TestComponent initialExpiresAt="2025-12-15T19:03:00.000Z" />);

    await act(async () => {
      screen.getByText('Release').click();
    });

    expect(screen.getByTestId('isHolding')).toHaveTextContent('false');
    expect(screen.getByTestId('expiresAt')).toHaveTextContent('null');
  });

  it('should handle expiration', async () => {
    render(<TestComponent initialExpiresAt="2025-12-15T19:03:00.000Z" />);

    await act(async () => {
      screen.getByText('Expire').click();
    });

    expect(screen.getByTestId('isHolding')).toHaveTextContent('false');
  });
});
