/**
 * Geocoding API client
 * Uses OpenStreetMap Nominatim for address-to-coordinates conversion
 * (Free, no API key required, respects usage policy)
 * 
 * IMPORTANT: Nominatim usage policy requires max 1 request/second
 * This module implements rate limiting to comply with the policy.
 */

// Rate limiting: track last request time to enforce 1 req/sec policy
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL_MS = 1100; // 1.1 seconds to be safe

async function waitForRateLimit(): Promise<void> {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL_MS) {
    const waitTime = MIN_REQUEST_INTERVAL_MS - timeSinceLastRequest;
    await new Promise(resolve => setTimeout(resolve, waitTime));
  }
  
  lastRequestTime = Date.now();
}

export interface GeocodingResult {
  lat: number;
  lng: number;
  displayName: string;
  confidence: number;
}

export interface AddressInput {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

/**
 * Geocode an address to lat/lng coordinates
 * Uses OpenStreetMap Nominatim API
 */
export async function geocodeAddress(address: AddressInput): Promise<GeocodingResult | null> {
  try {
    // Respect Nominatim rate limit
    await waitForRateLimit();
    
    // Build search query
    const query = [
      address.street,
      address.city,
      address.state,
      address.postalCode,
      address.country,
    ]
      .filter(Boolean)
      .join(', ');

    // Use Nominatim API (respecting usage policy with proper headers)
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?` +
        new URLSearchParams({
          q: query,
          format: 'json',
          limit: '1',
          addressdetails: '1',
        }),
      {
        headers: {
          'User-Agent': 'RestaurantReservationApp/1.0',
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('Geocoding API error:', response.status);
      return null;
    }

    const results = await response.json();

    if (!results || results.length === 0) {
      return null;
    }

    const result = results[0];

    return {
      lat: parseFloat(result.lat),
      lng: parseFloat(result.lon),
      displayName: result.display_name,
      confidence: result.importance || 0.5,
    };
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

/**
 * Reverse geocode coordinates to address
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ displayName: string; address: Partial<AddressInput> } | null> {
  try {
    // Respect Nominatim rate limit
    await waitForRateLimit();
    
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?` +
        new URLSearchParams({
          lat: lat.toString(),
          lon: lng.toString(),
          format: 'json',
          addressdetails: '1',
        }),
      {
        headers: {
          'User-Agent': 'RestaurantReservationApp/1.0',
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('Reverse geocoding API error:', response.status);
      return null;
    }

    const result = await response.json();

    if (!result || result.error) {
      return null;
    }

    const addr = result.address || {};

    return {
      displayName: result.display_name,
      address: {
        street: [addr.house_number, addr.road].filter(Boolean).join(' '),
        city: addr.city || addr.town || addr.village || '',
        state: addr.state || '',
        postalCode: addr.postcode || '',
        country: addr.country || '',
      },
    };
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return null;
  }
}

/**
 * Debounced geocoding hook helper
 */
export function createDebouncedGeocoder(delayMs: number = 500) {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return (
    address: AddressInput,
    callback: (result: GeocodingResult | null) => void
  ) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(async () => {
      const result = await geocodeAddress(address);
      callback(result);
    }, delayMs);
  };
}

