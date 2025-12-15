import { renderHook, act } from '@testing-library/react';
import { useSwipe } from '@/hooks/useSwipe';
import { TouchEvent } from 'react';

describe('useSwipe', () => {
  const createTouchEvent = (clientX: number): Partial<TouchEvent> => ({
    targetTouches: [{ clientX }] as unknown as TouchList,
  });

  describe('swipe detection', () => {
    it('should call onSwipeLeft when swiping left (distance > threshold)', () => {
      const onSwipeLeft = jest.fn();
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, onSwipeRight, threshold: 50 })
      );

      // Simulate touch start at x=200
      act(() => {
        result.current.onTouchStart(createTouchEvent(200) as TouchEvent);
      });

      // Simulate touch move to x=100 (moving left by 100px)
      act(() => {
        result.current.onTouchMove(createTouchEvent(100) as TouchEvent);
      });

      // Simulate touch end
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).toHaveBeenCalledTimes(1);
      expect(onSwipeRight).not.toHaveBeenCalled();
    });

    it('should call onSwipeRight when swiping right (distance > threshold)', () => {
      const onSwipeLeft = jest.fn();
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, onSwipeRight, threshold: 50 })
      );

      // Simulate touch start at x=100
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });

      // Simulate touch move to x=200 (moving right by 100px)
      act(() => {
        result.current.onTouchMove(createTouchEvent(200) as TouchEvent);
      });

      // Simulate touch end
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeRight).toHaveBeenCalledTimes(1);
      expect(onSwipeLeft).not.toHaveBeenCalled();
    });

    it('should NOT trigger swipe when distance is below threshold', () => {
      const onSwipeLeft = jest.fn();
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, onSwipeRight, threshold: 50 })
      );

      // Simulate touch start at x=100
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });

      // Simulate touch move to x=130 (only 30px movement, below 50px threshold)
      act(() => {
        result.current.onTouchMove(createTouchEvent(130) as TouchEvent);
      });

      // Simulate touch end
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).not.toHaveBeenCalled();
      expect(onSwipeRight).not.toHaveBeenCalled();
    });

    it('should NOT trigger swipe when no touch move occurred', () => {
      const onSwipeLeft = jest.fn();
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, onSwipeRight })
      );

      // Only touch start, no move
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });

      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).not.toHaveBeenCalled();
      expect(onSwipeRight).not.toHaveBeenCalled();
    });
  });

  describe('threshold customization', () => {
    it('should use default threshold of 50', () => {
      const onSwipeLeft = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft })
      );

      // 40px movement should NOT trigger (default threshold is 50)
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(60) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).not.toHaveBeenCalled();
    });

    it('should respect custom threshold', () => {
      const onSwipeLeft = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, threshold: 20 })
      );

      // 30px movement should trigger with 20px threshold
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(70) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).toHaveBeenCalledTimes(1);
    });
  });

  describe('optional callbacks', () => {
    it('should work with only onSwipeLeft provided', () => {
      const onSwipeLeft = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft })
      );

      act(() => {
        result.current.onTouchStart(createTouchEvent(200) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).toHaveBeenCalled();
    });

    it('should work with only onSwipeRight provided', () => {
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeRight })
      );

      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(200) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeRight).toHaveBeenCalled();
    });

    it('should work with no callbacks provided', () => {
      const { result } = renderHook(() => useSwipe({}));

      // Should not throw
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(200) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });
    });
  });

  describe('edge cases', () => {
    it('should handle exact threshold value', () => {
      const onSwipeLeft = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, threshold: 50 })
      );

      // Exactly 50px movement should NOT trigger (needs to be > threshold)
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(50) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).not.toHaveBeenCalled();
    });

    it('should handle just above threshold', () => {
      const onSwipeLeft = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, threshold: 50 })
      );

      // 51px movement should trigger
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(49) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).toHaveBeenCalled();
    });

    it('should reset touch state for consecutive swipes', () => {
      const onSwipeLeft = jest.fn();
      const onSwipeRight = jest.fn();

      const { result } = renderHook(() =>
        useSwipe({ onSwipeLeft, onSwipeRight, threshold: 50 })
      );

      // First swipe left
      act(() => {
        result.current.onTouchStart(createTouchEvent(200) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeLeft).toHaveBeenCalledTimes(1);

      // Second swipe right
      act(() => {
        result.current.onTouchStart(createTouchEvent(100) as TouchEvent);
      });
      act(() => {
        result.current.onTouchMove(createTouchEvent(200) as TouchEvent);
      });
      act(() => {
        result.current.onTouchEnd();
      });

      expect(onSwipeRight).toHaveBeenCalledTimes(1);
    });
  });
});
