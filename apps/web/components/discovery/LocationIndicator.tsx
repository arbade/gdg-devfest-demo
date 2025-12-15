'use client';

import { MapPin, ChevronDown, Loader2, Navigation } from 'lucide-react';
import { useState, useCallback, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useGeolocation, GeoCoordinates } from '@/hooks';
import { cn } from '@/lib/utils';

/**
 * Location data
 */
export interface LocationData {
  coordinates: GeoCoordinates | null;
  displayName: string;
  isCurrentLocation: boolean;
}

/**
 * LocationIndicator Props
 */
export interface LocationIndicatorProps {
  /** Current location */
  location?: LocationData;
  /** Callback when location changes */
  onLocationChange?: (location: LocationData) => void;
  /** Additional CSS classes */
  className?: string;
  /** Whether the indicator is disabled */
  disabled?: boolean;
}

/**
 * LocationIndicator - Display and select search location
 *
 * Story 3.10: Discovery Page Layout - AC2
 *
 * Features:
 * - Shows current location name or "Current Location"
 * - Integrates with useGeolocation hook
 * - Dropdown for location options
 * - Manual location input mode
 * - Handles permission denied gracefully
 *
 * @example
 * ```tsx
 * <LocationIndicator
 *   location={location}
 *   onLocationChange={setLocation}
 * />
 * ```
 */
export function LocationIndicator({
  location,
  onLocationChange,
  className,
  disabled = false,
}: LocationIndicatorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [manualLocation, setManualLocation] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  const {
    coordinates,
    isLoading,
    error,
    requestLocation,
  } = useGeolocation();

  // Handle "Use current location" click
  const handleUseCurrentLocation = useCallback(() => {
    requestLocation();
    // We'll wait for the effect to update
  }, [requestLocation]);

  // Effect to update location when geolocation succeeds
  useEffect(() => {
    if (coordinates && !location?.isCurrentLocation && isLoading === false && !error) {
      onLocationChange?.({
        coordinates,
        displayName: 'Current Location',
        isCurrentLocation: true,
      });
      setIsOpen(false);
      setShowManualInput(false);
    }
  }, [coordinates, location?.isCurrentLocation, isLoading, error, onLocationChange]);

  // Handle manual location submission
  const handleManualSubmit = useCallback(() => {
    if (manualLocation.trim()) {
      // For manual locations, we don't have coordinates
      // In a real app, you'd geocode the address
      onLocationChange?.({
        coordinates: null,
        displayName: manualLocation.trim(),
        isCurrentLocation: false,
      });
      setIsOpen(false);
      setManualLocation('');
      setShowManualInput(false);
    }
  }, [manualLocation, onLocationChange]);

  // Clear location
  const handleClearLocation = useCallback(() => {
    onLocationChange?.({
      coordinates: null,
      displayName: '',
      isCurrentLocation: false,
    });
    setIsOpen(false);
  }, [onLocationChange]);

  const displayText = location?.displayName || 'Set Location';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          className={cn(
            'h-9 gap-1.5 rounded-full border-dashed',
            location?.displayName && 'border-solid border-brand-primary/50 bg-brand-primary/5',
            className
          )}
          aria-label={`Location: ${displayText}. Click to change.`}
        >
          <MapPin className="h-4 w-4 text-brand-primary" />
          <span className="max-w-32 truncate">{displayText}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-64 p-3" align="start">
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Choose location</h4>

          {/* Use current location button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUseCurrentLocation}
            disabled={isLoading}
            className="w-full justify-start gap-2"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4" />
            )}
            Use current location
          </Button>

          {/* Error message */}
          {error && (
            <p className="text-xs text-destructive px-2">
              {error}. Please enter a location manually.
            </p>
          )}

          {/* Manual location input */}
          {showManualInput ? (
            <div className="space-y-2">
              <Input
                type="text"
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                placeholder="Enter city or address..."
                className="h-9 text-sm"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleManualSubmit();
                  }
                }}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleManualSubmit}
                  disabled={!manualLocation.trim()}
                  className="flex-1"
                >
                  Set Location
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowManualInput(false);
                    setManualLocation('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowManualInput(true)}
              className="w-full justify-start gap-2"
            >
              <MapPin className="h-4 w-4" />
              Enter location manually
            </Button>
          )}

          {/* Clear location */}
          {location?.displayName && (
            <>
              <div className="border-t" />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearLocation}
                className="w-full justify-start text-muted-foreground"
              >
                Clear location
              </Button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
