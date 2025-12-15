'use client';

import { Search, X } from 'lucide-react';
import { useState, useCallback, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * SearchBar Props
 */
export interface SearchBarProps {
  /** Current search value (controlled mode) */
  value?: string;
  /** Default value (uncontrolled mode) */
  defaultValue?: string;
  /** Callback when search value changes (after debounce) */
  onChange?: (value: string) => void;
  /** Callback for immediate value change (before debounce) */
  onValueChange?: (value: string) => void;
  /** Callback when Enter is pressed */
  onSearch?: (value: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Debounce delay in ms */
  debounceMs?: number;
  /** Additional CSS classes */
  className?: string;
  /** Whether the search bar is disabled */
  disabled?: boolean;
  /** Auto focus on mount */
  autoFocus?: boolean;
}

/**
 * SearchBar - Prominent search input with debounce
 *
 * Story 3.10: Discovery Page Layout - AC1
 *
 * Features:
 * - Debounced search (300ms default)
 * - Search icon and clear button
 * - Keyboard accessibility (Enter to search, Escape to clear)
 * - Controlled and uncontrolled modes
 * - Full-width on mobile
 *
 * @example
 * ```tsx
 * <SearchBar
 *   value={query}
 *   onChange={handleSearch}
 *   placeholder="Search restaurants..."
 * />
 * ```
 */
export function SearchBar({
  value: controlledValue,
  defaultValue = '',
  onChange,
  onValueChange,
  onSearch,
  placeholder = 'Search restaurants by name...',
  debounceMs = 300,
  className,
  disabled = false,
  autoFocus = false,
}: SearchBarProps) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = isControlled ? controlledValue : internalValue;

  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout>>();

  // Handle value change with debounce
  const handleChange = useCallback(
    (newValue: string) => {
      // Update internal state for uncontrolled mode
      if (!isControlled) {
        setInternalValue(newValue);
      }

      // Immediate callback
      onValueChange?.(newValue);

      // Clear existing debounce timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Set new debounce timer
      debounceTimerRef.current = setTimeout(() => {
        onChange?.(newValue);
      }, debounceMs);
    },
    [isControlled, onChange, onValueChange, debounceMs]
  );

  // Clear value
  const handleClear = useCallback(() => {
    handleChange('');
    inputRef.current?.focus();
  }, [handleChange]);

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        // Cancel debounce and trigger immediate search
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        onChange?.(value);
        onSearch?.(value);
      } else if (e.key === 'Escape') {
        handleClear();
      }
    },
    [value, onChange, onSearch, handleClear]
  );

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return (
    <div className={cn('relative w-full', className)}>
      {/* Search icon */}
      <Search
        className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />

      {/* Input */}
      <Input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        className={cn(
          'h-12 pl-10 pr-10 text-base',
          'focus-visible:ring-2 focus-visible:ring-brand-primary',
          disabled && 'cursor-not-allowed opacity-50'
        )}
        aria-label="Search restaurants"
      />

      {/* Clear button */}
      {value && !disabled && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleClear}
          className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
