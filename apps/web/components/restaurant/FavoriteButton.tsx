'use client';

import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';

/**
 * FavoriteButton Props
 */
interface FavoriteButtonProps {
  /** Restaurant ID to favorite */
  restaurantId: string;
  /** Additional CSS classes */
  className?: string;
  /** Button size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Whether to show as icon only (no background) */
  variant?: 'default' | 'ghost' | 'overlay';
  /** Callback when favorite status changes */
  onToggle?: (isFavorited: boolean) => void;
}

/**
 * FavoriteButton Component (Story 3.8)
 *
 * A heart icon button for adding/removing restaurants from favorites.
 *
 * Features:
 * - Heart icon with filled/outline states (AC1, AC2)
 * - Optimistic UI update with rollback (AC1, AC2)
 * - Loading state with pulse animation (Task 3.4)
 * - Unauthenticated user redirect to login (AC5)
 * - Accessible with proper ARIA labels
 *
 * @example
 * ```tsx
 * <FavoriteButton restaurantId="123" size="md" />
 * ```
 */
export function FavoriteButton({
  restaurantId,
  className,
  size = 'md',
  variant = 'ghost',
  onToggle,
}: FavoriteButtonProps) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { isFavorite, toggleFavorite, isOperating } = useFavorites();

  const [isAnimating, setIsAnimating] = useState(false);
  const isFavorited = isFavorite(restaurantId);

  /**
   * Handle button click
   * - Prevent event bubbling (for use in cards)
   * - Redirect to login if not authenticated
   * - Toggle favorite with animation
   */
  const handleClick = useCallback(
    async (e: React.MouseEvent) => {
      // Prevent card navigation when button is inside a clickable card
      e.preventDefault();
      e.stopPropagation();

      // Redirect to login if not authenticated (AC5)
      if (!isAuthenticated) {
        // Store the current page and intended action for after login
        const returnUrl = typeof window !== 'undefined' ? window.location.pathname : '/';
        router.push(`/login?returnUrl=${encodeURIComponent(returnUrl)}&action=favorite&restaurantId=${restaurantId}`);
        return;
      }

      // Trigger animation
      setIsAnimating(true);
      setTimeout(() => setIsAnimating(false), 300);

      // Toggle favorite
      const success = await toggleFavorite(restaurantId);

      if (success && onToggle) {
        onToggle(!isFavorited);
      }

      // Haptic feedback on mobile (if supported)
      if ('vibrate' in navigator) {
        navigator.vibrate(10);
      }
    },
    [isAuthenticated, router, restaurantId, toggleFavorite, isFavorited, onToggle]
  );

  // Size mapping
  const iconSize = {
    sm: 16,
    md: 20,
    lg: 24,
  }[size];

  const buttonSize = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
  }[size];

  // Variant styles
  const variantStyles = {
    default: 'bg-background/80 hover:bg-background/90 backdrop-blur-sm',
    ghost: 'hover:bg-muted',
    overlay: 'bg-black/30 hover:bg-black/50 text-white backdrop-blur-sm',
  }[variant];

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        'rounded-full transition-all duration-150',
        buttonSize,
        variantStyles,
        // Loading state
        isOperating && 'animate-pulse pointer-events-none',
        // Animation on toggle
        isAnimating && 'scale-110',
        className
      )}
      onClick={handleClick}
      disabled={isOperating}
      aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={isFavorited}
    >
      <Heart
        className={cn(
          'transition-all duration-150',
          // Filled when favorited
          isFavorited
            ? 'fill-red-500 text-red-500'
            : variant === 'overlay'
              ? 'text-white'
              : 'text-muted-foreground hover:text-red-400',
          // Scale animation
          isAnimating && 'scale-125'
        )}
        size={iconSize}
      />
    </Button>
  );
}

export default FavoriteButton;
