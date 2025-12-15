import { cn } from '@/lib/utils';

/**
 * Skeleton Props
 */
interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accessible label for screen readers */
  'aria-label'?: string;
}

/**
 * Skeleton - Loading placeholder component
 *
 * A simple skeleton component for displaying loading states.
 * Includes accessibility attributes for screen readers.
 */
function Skeleton({
  className,
  'aria-label': ariaLabel = 'Loading...',
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-muted', className)}
      role="status"
      aria-busy="true"
      aria-label={ariaLabel}
      {...props}
    />
  );
}

export { Skeleton };
