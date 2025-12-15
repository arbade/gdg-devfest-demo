'use client';

import type {
  CommonRequests,
  CelebrationType,
  DietaryRestrictions,
} from '@repo/shared-types';
import { useState, useCallback, KeyboardEvent, useRef, useEffect } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * Props for QuickSelectRequests component
 */
export interface QuickSelectRequestsProps {
  /** Current value of common requests */
  value: CommonRequests;
  /** Callback when value changes */
  onChange: (value: CommonRequests) => void;
  /** Whether the component is disabled */
  disabled?: boolean;
}

/**
 * Quick-select option configuration
 */
interface QuickSelectOption {
  id: keyof CommonRequests | 'celebration' | 'dietaryRestrictions';
  label: string;
  icon: string;
  hasSubOptions: boolean;
}

/**
 * Main quick-select options
 */
const QUICK_SELECT_OPTIONS: QuickSelectOption[] = [
  { id: 'highChair', label: 'High chair', icon: '👶', hasSubOptions: false },
  { id: 'wheelchairAccessible', label: 'Wheelchair access', icon: '♿', hasSubOptions: false },
  { id: 'celebration', label: 'Celebrating', icon: '🎉', hasSubOptions: true },
  { id: 'dietaryRestrictions', label: 'Dietary restrictions', icon: '🍽️', hasSubOptions: true },
];

/**
 * Celebration type options
 */
const CELEBRATION_OPTIONS: { value: CelebrationType; label: string }[] = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'engagement', label: 'Engagement' },
  { value: 'other', label: 'Other' },
];

/**
 * Dietary restriction options
 */
const DIETARY_OPTIONS: { key: keyof Omit<DietaryRestrictions, 'other'>; label: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'glutenFree', label: 'Gluten-free' },
  { key: 'nutAllergy', label: 'Nut allergy' },
];

/**
 * QuickSelectRequests Component (Story 4.11)
 *
 * Provides quick-select options for common reservation requests.
 *
 * Features:
 * - 4 quick-select options: High chair, Wheelchair access, Celebrating, Dietary restrictions
 * - Sub-options for Celebration (birthday, anniversary, engagement, other)
 * - Sub-options for Dietary restrictions (multi-select)
 * - Full keyboard navigation
 * - ARIA attributes for accessibility
 * - Visual feedback for selected items
 */
export function QuickSelectRequests({
  value,
  onChange,
  disabled = false,
}: QuickSelectRequestsProps) {
  const [expandedOption, setExpandedOption] = useState<string | null>(null);
  const celebrationOtherRef = useRef<HTMLInputElement>(null);
  const dietaryOtherRef = useRef<HTMLInputElement>(null);

  // Sync expandedOption with value prop (ISSUE #3 fix)
  // This ensures sub-options are shown when value is set externally
  useEffect(() => {
    if (value.celebration && expandedOption !== 'celebration') {
      setExpandedOption('celebration');
    } else if (value.dietaryRestrictions && !value.celebration && expandedOption !== 'dietaryRestrictions') {
      setExpandedOption('dietaryRestrictions');
    } else if (!value.celebration && !value.dietaryRestrictions && expandedOption !== null) {
      // Only clear if no expandable options are selected
      if (expandedOption === 'celebration' || expandedOption === 'dietaryRestrictions') {
        setExpandedOption(null);
      }
    }
  }, [value.celebration, value.dietaryRestrictions, expandedOption]);

  // Focus "other" input when it becomes relevant
  useEffect(() => {
    if (value.celebration?.type === 'other' && expandedOption === 'celebration') {
      celebrationOtherRef.current?.focus();
    }
  }, [value.celebration?.type, expandedOption]);

  /**
   * Toggle a boolean option (highChair, wheelchairAccessible)
   */
  const toggleBooleanOption = useCallback(
    (optionId: 'highChair' | 'wheelchairAccessible') => {
      if (disabled) return;
      onChange({
        ...value,
        [optionId]: !value[optionId],
      });
    },
    [value, onChange, disabled]
  );

  /**
   * Toggle celebration section
   */
  const toggleCelebration = useCallback(() => {
    if (disabled) return;
    if (value.celebration) {
      // Clear celebration
      const newValue = { ...value };
      delete newValue.celebration;
      onChange(newValue);
      setExpandedOption(null);
    } else {
      // Set default celebration type
      onChange({
        ...value,
        celebration: { type: 'birthday' },
      });
      setExpandedOption('celebration');
    }
  }, [value, onChange, disabled]);

  /**
   * Toggle dietary restrictions section
   */
  const toggleDietaryRestrictions = useCallback(() => {
    if (disabled) return;
    if (value.dietaryRestrictions) {
      // Clear dietary restrictions
      const newValue = { ...value };
      delete newValue.dietaryRestrictions;
      onChange(newValue);
      setExpandedOption(null);
    } else {
      // Initialize empty dietary restrictions
      onChange({
        ...value,
        dietaryRestrictions: {},
      });
      setExpandedOption('dietaryRestrictions');
    }
  }, [value, onChange, disabled]);

  /**
   * Update celebration type
   */
  const setCelebrationType = useCallback(
    (type: CelebrationType) => {
      if (disabled) return;
      onChange({
        ...value,
        celebration: {
          ...value.celebration,
          type,
          details: type === 'other' ? value.celebration?.details : undefined,
        },
      });
    },
    [value, onChange, disabled]
  );

  /**
   * Update celebration "other" details
   */
  const setCelebrationDetails = useCallback(
    (details: string) => {
      if (disabled) return;
      onChange({
        ...value,
        celebration: {
          type: 'other',
          details: details || undefined,
        },
      });
    },
    [value, onChange, disabled]
  );

  /**
   * Toggle a dietary restriction option
   */
  const toggleDietaryOption = useCallback(
    (key: keyof Omit<DietaryRestrictions, 'other'>) => {
      if (disabled) return;
      const current = value.dietaryRestrictions || {};
      onChange({
        ...value,
        dietaryRestrictions: {
          ...current,
          [key]: !current[key],
        },
      });
    },
    [value, onChange, disabled]
  );

  /**
   * Update dietary "other" text
   */
  const setDietaryOther = useCallback(
    (other: string) => {
      if (disabled) return;
      const current = value.dietaryRestrictions || {};
      onChange({
        ...value,
        dietaryRestrictions: {
          ...current,
          other: other || undefined,
        },
      });
    },
    [value, onChange, disabled]
  );

  /**
   * Handle option click
   */
  const handleOptionClick = useCallback(
    (option: QuickSelectOption) => {
      if (disabled) return;
      switch (option.id) {
        case 'highChair':
        case 'wheelchairAccessible':
          toggleBooleanOption(option.id);
          break;
        case 'celebration':
          toggleCelebration();
          break;
        case 'dietaryRestrictions':
          toggleDietaryRestrictions();
          break;
      }
    },
    [disabled, toggleBooleanOption, toggleCelebration, toggleDietaryRestrictions]
  );

  /**
   * Check if an option is selected
   */
  const isOptionSelected = useCallback(
    (optionId: string): boolean => {
      switch (optionId) {
        case 'highChair':
          return !!value.highChair;
        case 'wheelchairAccessible':
          return !!value.wheelchairAccessible;
        case 'celebration':
          return !!value.celebration;
        case 'dietaryRestrictions':
          return !!value.dietaryRestrictions;
        default:
          return false;
      }
    },
    [value]
  );

  /**
   * Handle keyboard navigation for main options
   */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, option: QuickSelectOption) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleOptionClick(option);
      }
    },
    [handleOptionClick]
  );

  /**
   * Handle keyboard for sub-options
   */
  const handleSubOptionKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, callback: () => void) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        callback();
      }
    },
    []
  );

  return (
    <div className="space-y-4">
      <Label id="quick-select-label">Common Requests</Label>

      {/* Main Options Grid */}
      <div
        className="grid grid-cols-2 gap-2"
        role="group"
        aria-labelledby="quick-select-label"
      >
        {QUICK_SELECT_OPTIONS.map((option) => {
          const selected = isOptionSelected(option.id);
          return (
            <button
              key={option.id}
              type="button"
              role="checkbox"
              aria-checked={selected}
              aria-label={option.label}
              aria-expanded={option.hasSubOptions ? expandedOption === option.id : undefined}
              disabled={disabled}
              onClick={() => handleOptionClick(option)}
              onKeyDown={(e) => handleKeyDown(e, option)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                selected
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-accent border-input',
                disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              <span aria-hidden="true">{option.icon}</span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {/* Celebration Sub-options */}
      {value.celebration && (
        <div
          className="ml-4 pl-4 border-l-2 border-primary/20 space-y-3"
          role="radiogroup"
          aria-label="Celebration type"
        >
          <p className="text-sm text-muted-foreground">What are you celebrating?</p>
          <div className="flex flex-wrap gap-2">
            {CELEBRATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={value.celebration?.type === opt.value}
                disabled={disabled}
                onClick={() => setCelebrationType(opt.value)}
                onKeyDown={(e) => handleSubOptionKeyDown(e, () => setCelebrationType(opt.value))}
                className={cn(
                  'px-3 py-1.5 rounded-full text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                  value.celebration?.type === opt.value
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/80',
                  disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Other celebration details input */}
          {value.celebration?.type === 'other' && (
            <div className="mt-2">
              <Label htmlFor="celebration-other" className="sr-only">
                Celebration details
              </Label>
              <Input
                ref={celebrationOtherRef}
                id="celebration-other"
                type="text"
                placeholder="What's the occasion?"
                value={value.celebration?.details || ''}
                onChange={(e) => setCelebrationDetails(e.target.value)}
                disabled={disabled}
                className="max-w-xs"
                aria-label="Celebration details"
              />
            </div>
          )}
        </div>
      )}

      {/* Dietary Restrictions Sub-options */}
      {value.dietaryRestrictions && (
        <div
          className="ml-4 pl-4 border-l-2 border-primary/20 space-y-3"
          role="group"
          aria-label="Dietary restrictions"
        >
          <p className="text-sm text-muted-foreground">Select all that apply:</p>
          <div className="flex flex-wrap gap-2">
            {DIETARY_OPTIONS.map((opt) => {
              const isChecked = value.dietaryRestrictions?.[opt.key] ?? false;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  disabled={disabled}
                  onClick={() => toggleDietaryOption(opt.key)}
                  onKeyDown={(e) => handleSubOptionKeyDown(e, () => toggleDietaryOption(opt.key))}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                    isChecked
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Other dietary restriction input */}
          <div className="mt-2">
            <Label htmlFor="dietary-other" className="sr-only">
              Other dietary restrictions
            </Label>
            <Input
              ref={dietaryOtherRef}
              id="dietary-other"
              type="text"
              placeholder="Other restrictions..."
              value={value.dietaryRestrictions?.other || ''}
              onChange={(e) => setDietaryOther(e.target.value)}
              disabled={disabled}
              className="max-w-xs"
              aria-label="Other dietary restrictions"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Export props type for external use
 */
export type { QuickSelectRequestsProps };
