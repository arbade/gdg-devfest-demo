'use client';

import { useState, useRef, useEffect } from 'react';
import { X, ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

/**
 * Predefined cuisine types for restaurants
 */
export const CUISINE_TYPES = [
  'American',
  'Italian',
  'Mexican',
  'Chinese',
  'Japanese',
  'Thai',
  'Indian',
  'French',
  'Mediterranean',
  'Greek',
  'Korean',
  'Vietnamese',
  'Spanish',
  'Middle Eastern',
  'Turkish',
  'Brazilian',
  'Peruvian',
  'Caribbean',
  'African',
  'German',
  'British',
  'Irish',
  'Seafood',
  'Steakhouse',
  'BBQ',
  'Pizza',
  'Sushi',
  'Ramen',
  'Vegetarian',
  'Vegan',
  'Farm-to-Table',
  'Fusion',
  'Gastropub',
  'Fine Dining',
  'Casual Dining',
  'Fast Casual',
  'Cafe',
  'Bakery',
  'Dessert',
] as const;

interface CuisineMultiSelectProps {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Multi-select dropdown for cuisine types
 */
export function CuisineMultiSelect({
  value,
  onChange,
  error,
  disabled = false,
}: CuisineMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter cuisines based on search
  const filteredCuisines = CUISINE_TYPES.filter((cuisine) =>
    cuisine.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelect = (cuisine: string) => {
    if (value.includes(cuisine)) {
      onChange(value.filter((c) => c !== cuisine));
    } else {
      onChange([...value, cuisine]);
    }
    setSearchQuery('');
  };

  const handleRemove = (cuisine: string) => {
    onChange(value.filter((c) => c !== cuisine));
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Selected cuisines as badges */}
      <div
        className={cn(
          'min-h-[42px] p-2 border rounded-md flex flex-wrap gap-1.5 cursor-text',
          isOpen && 'ring-2 ring-blue-500 border-blue-500',
          error && 'border-red-500',
          disabled && 'bg-gray-100 cursor-not-allowed'
        )}
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
      >
        {value.map((cuisine) => (
          <Badge
            key={cuisine}
            variant="secondary"
            className="flex items-center gap-1 py-1 px-2"
          >
            {cuisine}
            {!disabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove(cuisine);
                }}
                className="hover:bg-gray-300 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </Badge>
        ))}

        {/* Search input */}
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setIsOpen(true)}
          placeholder={value.length === 0 ? 'Select cuisines...' : ''}
          className="flex-1 min-w-[120px] outline-none bg-transparent text-sm"
          disabled={disabled}
        />

        <ChevronDown
          className={cn(
            'h-4 w-4 text-gray-400 transition-transform ml-auto self-center',
            isOpen && 'transform rotate-180'
          )}
        />
      </div>

      {/* Error message */}
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}

      {/* Dropdown */}
      {isOpen && !disabled && (
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
          {filteredCuisines.length === 0 ? (
            <div className="p-3 text-sm text-gray-500 text-center">
              No cuisines found
            </div>
          ) : (
            filteredCuisines.map((cuisine) => {
              const isSelected = value.includes(cuisine);
              return (
                <button
                  key={cuisine}
                  type="button"
                  onClick={() => handleSelect(cuisine)}
                  className={cn(
                    'w-full px-3 py-2 text-left text-sm flex items-center justify-between',
                    'hover:bg-gray-100 transition-colors',
                    isSelected && 'bg-blue-50'
                  )}
                >
                  <span>{cuisine}</span>
                  {isSelected && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

