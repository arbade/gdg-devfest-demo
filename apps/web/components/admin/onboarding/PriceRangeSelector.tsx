'use client';

import { cn } from '@/lib/utils';

interface PriceRangeSelectorProps {
  value: number;
  onChange: (value: number) => void;
  error?: string;
  disabled?: boolean;
}

const PRICE_RANGES = [
  { value: 1, label: '$', description: 'Budget-friendly' },
  { value: 2, label: '$$', description: 'Moderate' },
  { value: 3, label: '$$$', description: 'Upscale' },
  { value: 4, label: '$$$$', description: 'Fine Dining' },
];

/**
 * Price range selector with $ to $$$$ buttons
 */
export function PriceRangeSelector({
  value,
  onChange,
  error,
  disabled = false,
}: PriceRangeSelectorProps) {
  return (
    <div>
      <div className="flex gap-2">
        {PRICE_RANGES.map((range) => (
          <button
            key={range.value}
            type="button"
            onClick={() => !disabled && onChange(range.value)}
            disabled={disabled}
            className={cn(
              'flex-1 py-3 px-4 rounded-lg border-2 transition-all duration-200',
              'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500',
              value === range.value
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300',
              disabled && 'opacity-50 cursor-not-allowed'
            )}
          >
            <div className="text-lg font-bold">{range.label}</div>
            <div className="text-xs text-gray-500 mt-0.5">{range.description}</div>
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </div>
  );
}

