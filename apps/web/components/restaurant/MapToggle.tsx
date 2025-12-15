'use client';

import { Map, List } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * View mode type
 */
export type ViewMode = 'list' | 'map';

/**
 * Props for MapToggle component
 */
export interface MapToggleProps {
  /** Current view mode */
  mode: ViewMode;
  /** Callback when mode changes */
  onModeChange: (mode: ViewMode) => void;
  /** Additional CSS classes */
  className?: string;
  /** Whether the toggle is disabled */
  disabled?: boolean;
}

/**
 * MapToggle - Toggle button for switching between list and map views
 *
 * Provides a compact button group to switch between viewing restaurant
 * results as a list/grid or on a map.
 *
 * @example
 * ```tsx
 * // With useViewPreference hook for localStorage persistence
 * import { useViewPreference } from '@/hooks';
 *
 * const { viewMode, setViewMode } = useViewPreference('list');
 *
 * <MapToggle
 *   mode={viewMode}
 *   onModeChange={setViewMode}
 * />
 * ```
 */
export function MapToggle({
  mode,
  onModeChange,
  className,
  disabled = false,
}: MapToggleProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border bg-muted p-1',
        className
      )}
      role="radiogroup"
      aria-label="View mode"
    >
      <Button
        variant={mode === 'list' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('list')}
        disabled={disabled}
        className={cn(
          'gap-1.5 px-3',
          mode === 'list' ? 'bg-background shadow-sm' : 'hover:bg-transparent'
        )}
        role="radio"
        aria-checked={mode === 'list'}
        aria-label="List view"
      >
        <List className="h-4 w-4" />
        <span className="hidden sm:inline">List</span>
      </Button>
      <Button
        variant={mode === 'map' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => onModeChange('map')}
        disabled={disabled}
        className={cn(
          'gap-1.5 px-3',
          mode === 'map' ? 'bg-background shadow-sm' : 'hover:bg-transparent'
        )}
        role="radio"
        aria-checked={mode === 'map'}
        aria-label="Map view"
      >
        <Map className="h-4 w-4" />
        <span className="hidden sm:inline">Map</span>
      </Button>
    </div>
  );
}
