'use client';

import { ChevronDown, X, Check } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * Available cuisine types
 */
export const CUISINE_TYPES = [
  'American',
  'Italian',
  'Japanese',
  'Chinese',
  'Mexican',
  'Indian',
  'Thai',
  'French',
  'Mediterranean',
  'Korean',
  'Vietnamese',
  'Greek',
  'Spanish',
  'Middle Eastern',
  'Caribbean',
] as const;

/**
 * Price range options
 */
export const PRICE_RANGES = [
  { value: 1, label: '$', description: 'Budget-friendly' },
  { value: 2, label: '$$', description: 'Moderate' },
  { value: 3, label: '$$$', description: 'Upscale' },
  { value: 4, label: '$$$$', description: 'Fine dining' },
] as const;

/**
 * Rating options
 */
export const RATING_OPTIONS = [
  { value: 3, label: '3+ Stars' },
  { value: 3.5, label: '3.5+ Stars' },
  { value: 4, label: '4+ Stars' },
  { value: 4.5, label: '4.5+ Stars' },
] as const;

/**
 * FilterChips Props
 */
export interface FilterChipsProps {
  /** Selected cuisine types */
  cuisine?: string[];
  /** Callback when cuisine selection changes */
  onCuisineChange?: (cuisine: string[]) => void;
  /** Selected price range */
  priceRange?: number;
  /** Callback when price range changes */
  onPriceRangeChange?: (priceRange: number | undefined) => void;
  /** Selected minimum rating */
  minRating?: number;
  /** Callback when rating changes */
  onMinRatingChange?: (rating: number | undefined) => void;
  /** Whether there are active filters */
  hasActiveFilters?: boolean;
  /** Callback to clear all filters */
  onClearAll?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * FilterChip - Individual filter button with popover
 */
interface FilterChipProps {
  label: string;
  isActive: boolean;
  activeLabel?: string;
  children: React.ReactNode;
  className?: string;
}

function FilterChip({
  label,
  isActive,
  activeLabel,
  children,
  className,
}: FilterChipProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'h-9 gap-1.5 rounded-full shrink-0',
            isActive && 'border-brand-primary bg-brand-primary/10 text-brand-primary',
            className
          )}
        >
          {isActive && activeLabel ? activeLabel : label}
          <ChevronDown className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="start">
        {children}
      </PopoverContent>
    </Popover>
  );
}

/**
 * FilterChips - Horizontal scrollable filter chips
 *
 * Story 3.10: Discovery Page Layout - AC3
 *
 * Features:
 * - Horizontal scrollable container
 * - Cuisine multi-select filter
 * - Price range single select
 * - Rating filter
 * - Clear all button when filters active
 *
 * @example
 * ```tsx
 * <FilterChips
 *   cuisine={selectedCuisines}
 *   onCuisineChange={setCuisines}
 *   priceRange={priceRange}
 *   onPriceRangeChange={setPriceRange}
 * />
 * ```
 */
export function FilterChips({
  cuisine = [],
  onCuisineChange,
  priceRange,
  onPriceRangeChange,
  minRating,
  onMinRatingChange,
  hasActiveFilters = false,
  onClearAll,
  className,
}: FilterChipsProps) {
  // Toggle cuisine selection
  const toggleCuisine = (type: string) => {
    if (cuisine.includes(type)) {
      onCuisineChange?.(cuisine.filter((c) => c !== type));
    } else {
      onCuisineChange?.([...cuisine, type]);
    }
  };

  // Get cuisine label
  const cuisineLabel = cuisine.length > 0
    ? cuisine.length === 1
      ? cuisine[0]
      : `${cuisine.length} cuisines`
    : undefined;

  // Get price label
  const priceLabel = priceRange
    ? '$'.repeat(priceRange)
    : undefined;

  // Get rating label
  const ratingLabel = minRating
    ? `${minRating}+ stars`
    : undefined;

  return (
    <div
      className={cn(
        'flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide',
        className
      )}
      role="group"
      aria-label="Filter options"
    >
      {/* Cuisine Filter */}
      <FilterChip
        label="Cuisine"
        isActive={cuisine.length > 0}
        activeLabel={cuisineLabel}
      >
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Cuisine Type</h4>
          <div className="max-h-48 overflow-y-auto space-y-2">
            {CUISINE_TYPES.map((type) => (
              <label
                key={type}
                className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 px-1 py-0.5 rounded"
              >
                <Checkbox
                  checked={cuisine.includes(type)}
                  onCheckedChange={() => toggleCuisine(type)}
                />
                <span className="text-sm">{type}</span>
              </label>
            ))}
          </div>
          {cuisine.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onCuisineChange?.([])}
              className="w-full"
            >
              Clear cuisine filter
            </Button>
          )}
        </div>
      </FilterChip>

      {/* Price Range Filter */}
      <FilterChip
        label="Price"
        isActive={!!priceRange}
        activeLabel={priceLabel}
      >
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Price Range</h4>
          <div className="space-y-1">
            {PRICE_RANGES.map((option) => (
              <Button
                key={option.value}
                variant={priceRange === option.value ? 'default' : 'ghost'}
                size="sm"
                onClick={() =>
                  onPriceRangeChange?.(
                    priceRange === option.value ? undefined : option.value
                  )
                }
                className="w-full justify-between"
              >
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">
                  {option.description}
                </span>
              </Button>
            ))}
          </div>
        </div>
      </FilterChip>

      {/* Rating Filter */}
      <FilterChip
        label="Rating"
        isActive={!!minRating}
        activeLabel={ratingLabel}
      >
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Minimum Rating</h4>
          <div className="space-y-1">
            {RATING_OPTIONS.map((option) => (
              <Button
                key={option.value}
                variant={minRating === option.value ? 'default' : 'ghost'}
                size="sm"
                onClick={() =>
                  onMinRatingChange?.(
                    minRating === option.value ? undefined : option.value
                  )
                }
                className="w-full justify-start gap-2"
              >
                {minRating === option.value && (
                  <Check className="h-4 w-4" />
                )}
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      </FilterChip>

      {/* Clear All Button */}
      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onClearAll}
          className="h-9 gap-1.5 rounded-full shrink-0 text-muted-foreground hover:text-destructive"
        >
          <X className="h-3 w-3" />
          Clear all
        </Button>
      )}
    </div>
  );
}
