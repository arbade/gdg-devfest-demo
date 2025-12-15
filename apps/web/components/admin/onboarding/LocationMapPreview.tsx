'use client';

import { useEffect, useState, useCallback } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { geocodeAddress, GeocodingResult, AddressInput } from '@/lib/api/geocoding';

interface LocationMapPreviewProps {
  address: AddressInput;
  location: { lat: number; lng: number } | null;
  onLocationChange: (location: { lat: number; lng: number }) => void;
  onGeocodingComplete?: (result: GeocodingResult) => void;
}

/**
 * Map preview component with geocoding integration
 * Shows restaurant location on a static map with option to adjust
 */
export function LocationMapPreview({
  address,
  location,
  onLocationChange,
  onGeocodingComplete,
}: LocationMapPreviewProps) {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [lastGeocodedAddress, setLastGeocodedAddress] = useState<string>('');

  // Create address string for comparison
  const addressString = [
    address.street,
    address.city,
    address.state,
    address.postalCode,
    address.country,
  ]
    .filter(Boolean)
    .join(', ');

  // Check if address is complete enough for geocoding
  const isAddressComplete =
    address.street && address.city && address.state && address.country;

  // Geocode address when it changes
  const handleGeocode = useCallback(async () => {
    if (!isAddressComplete) {
      return;
    }

    setIsGeocoding(true);
    setGeocodeError(null);

    try {
      const result = await geocodeAddress(address);

      if (result) {
        onLocationChange({ lat: result.lat, lng: result.lng });
        setLastGeocodedAddress(addressString);
        onGeocodingComplete?.(result);
      } else {
        setGeocodeError('Could not find location for this address');
      }
    } catch (error) {
      setGeocodeError('Failed to geocode address');
      console.error('Geocoding error:', error);
    } finally {
      setIsGeocoding(false);
    }
  }, [address, addressString, isAddressComplete, onLocationChange, onGeocodingComplete]);

  // Auto-geocode when address changes significantly
  useEffect(() => {
    if (isAddressComplete && addressString !== lastGeocodedAddress) {
      const timer = setTimeout(() => {
        handleGeocode();
      }, 1000); // Debounce 1 second

      return () => clearTimeout(timer);
    }
  }, [addressString, handleGeocode, isAddressComplete, lastGeocodedAddress]);

  // Generate static map URL (using OpenStreetMap tiles)
  const getMapImageUrl = () => {
    if (!location) return null;

    // Use OpenStreetMap static map service
    const zoom = 15;
    const width = 400;
    const height = 200;

    // Using OSM static map API (staticmap.openstreetmap.de)
    const params = new URLSearchParams({
      center: `${location.lat.toFixed(6)},${location.lng.toFixed(6)}`,
      zoom: zoom.toString(),
      size: `${width}x${height}`,
      markers: `${location.lat.toFixed(6)},${location.lng.toFixed(6)},red`,
    });
    return `https://staticmap.openstreetmap.de/staticmap.php?${params.toString()}`;
  };

  const mapImageUrl = getMapImageUrl();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">
          Location Preview
        </label>
        {isAddressComplete && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleGeocode}
            disabled={isGeocoding}
          >
            <RefreshCw
              className={`h-4 w-4 mr-1 ${isGeocoding ? 'animate-spin' : ''}`}
            />
            {isGeocoding ? 'Finding...' : 'Refresh'}
          </Button>
        )}
      </div>

      <div className="relative rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
        {!isAddressComplete ? (
          <div className="flex items-center justify-center h-48 text-gray-500">
            <div className="text-center">
              <MapPin className="h-8 w-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm">Enter a complete address to see location</p>
            </div>
          </div>
        ) : isGeocoding ? (
          <div className="flex items-center justify-center h-48">
            <div className="text-center">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 text-blue-500 animate-spin" />
              <p className="text-sm text-gray-600">Finding location...</p>
            </div>
          </div>
        ) : geocodeError ? (
          <div className="flex items-center justify-center h-48 text-red-500">
            <div className="text-center">
              <MapPin className="h-8 w-8 mx-auto mb-2" />
              <p className="text-sm">{geocodeError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleGeocode}
                className="mt-2"
              >
                Try Again
              </Button>
            </div>
          </div>
        ) : mapImageUrl ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mapImageUrl}
              alt="Restaurant location map"
              className="w-full h-48 object-cover"
            />
            {/* Map pin overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-red-500 text-white rounded-full p-2 shadow-lg">
                <MapPin className="h-5 w-5" />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-48 text-gray-500">
            <p className="text-sm">Location not available</p>
          </div>
        )}
      </div>

      {/* Coordinates display */}
      {location && (
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span>Lat: {location.lat.toFixed(6)}</span>
          <span>Lng: {location.lng.toFixed(6)}</span>
        </div>
      )}

      {/* Manual adjustment hint */}
      {location && (
        <p className="text-xs text-gray-500">
          Tip: You can manually adjust coordinates if needed by editing the values above.
        </p>
      )}
    </div>
  );
}

