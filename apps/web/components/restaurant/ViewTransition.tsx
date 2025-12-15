'use client';

import { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface ViewTransitionProps {
  /** Whether this view is currently active */
  isActive: boolean;
  /** Content to display */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Animation direction */
  direction?: 'fade' | 'slide-left' | 'slide-right' | 'slide-up';
}

/**
 * ViewTransition - Wrapper for animating view transitions
 *
 * Provides smooth enter/exit animations for list/map view switching.
 *
 * @example
 * ```tsx
 * <ViewTransition isActive={viewMode === 'list'} direction="slide-left">
 *   <RestaurantList restaurants={restaurants} />
 * </ViewTransition>
 * <ViewTransition isActive={viewMode === 'map'} direction="slide-right">
 *   <RestaurantMap restaurants={restaurants} />
 * </ViewTransition>
 * ```
 */
export function ViewTransition({
  isActive,
  children,
  className,
  direction = 'fade',
}: ViewTransitionProps) {
  const baseStyles = 'transition-all duration-300 ease-in-out';

  const activeStyles = {
    fade: 'opacity-100',
    'slide-left': 'opacity-100 translate-x-0',
    'slide-right': 'opacity-100 translate-x-0',
    'slide-up': 'opacity-100 translate-y-0',
  };

  const inactiveStyles = {
    fade: 'opacity-0 pointer-events-none absolute inset-0',
    'slide-left': 'opacity-0 -translate-x-4 pointer-events-none absolute inset-0',
    'slide-right': 'opacity-0 translate-x-4 pointer-events-none absolute inset-0',
    'slide-up': 'opacity-0 translate-y-4 pointer-events-none absolute inset-0',
  };

  if (!isActive) {
    return null; // Don't render inactive view to save resources
  }

  return (
    <div
      className={cn(
        baseStyles,
        isActive ? activeStyles[direction] : inactiveStyles[direction],
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * ViewContainer - Container for managing multiple view transitions
 *
 * Use this to wrap ViewTransition components for proper layout.
 */
export function ViewContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('relative', className)}>{children}</div>;
}
