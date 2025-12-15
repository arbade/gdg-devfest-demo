'use client';

import * as L from 'leaflet';
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
// Define GeoLocation inline to avoid import resolution issues
interface GeoLocation {
  lat: number;
  lng: number;
}
import 'leaflet/dist/leaflet.css';
import '@/styles/map-cluster.css';

// Fix Leaflet default marker icons in Next.js
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/images/map-marker-restaurant.svg',
  iconUrl: '/images/map-marker-restaurant.svg',
  shadowUrl: undefined,
});

/**
 * Restaurant data for map markers
 */
export interface MapRestaurant {
  id: string;
  name: string;
  slug: string;
  location: GeoLocation;
  cuisine: string[];
  priceRange: number;
  rating: number;
  reviewCount: number;
  photoUrl?: string | null;
}

/**
 * Props for MapContent component
 */
export interface MapContentProps {
  /** Array of restaurants to display as markers */
  restaurants: MapRestaurant[];
  /** Center of the map (defaults to SF) */
  center?: GeoLocation;
  /** Zoom level (defaults to 13) */
  zoom?: number;
  /** Callback when a restaurant marker is clicked */
  onMarkerClick?: (restaurant: MapRestaurant) => void;
  /** Callback when map bounds change */
  onBoundsChange?: (bounds: { north: number; south: number; east: number; west: number }) => void;
  /** Whether to show "Search this area" button */
  showSearchAreaButton?: boolean;
  /** Callback when "Search this area" is clicked */
  onSearchArea?: (center: GeoLocation, radius: number) => void;
  /** Currently selected restaurant ID */
  selectedRestaurantId?: string | null;
  /** Height of the map container */
  height?: string;
}

/**
 * Custom restaurant marker icon
 */
const restaurantIcon = new L.Icon({
  iconUrl: '/images/map-marker-restaurant.svg',
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -40],
});

/**
 * Selected marker icon (slightly larger)
 */
const selectedIcon = new L.Icon({
  iconUrl: '/images/map-marker-restaurant.svg',
  iconSize: [40, 50],
  iconAnchor: [20, 50],
  popupAnchor: [0, -50],
});

/**
 * Custom cluster icon creator
 * Creates a styled cluster marker with count badge
 */
const createClusterCustomIcon = (cluster: L.MarkerCluster): L.DivIcon => {
  const count = cluster.getChildCount();
  let size = 'small';
  let dimension = 40;

  if (count >= 10 && count < 50) {
    size = 'medium';
    dimension = 50;
  } else if (count >= 50) {
    size = 'large';
    dimension = 60;
  }

  return L.divIcon({
    html: `<div class="cluster-icon cluster-icon-${size}">
      <span>${count}</span>
    </div>`,
    className: 'custom-cluster-icon',
    iconSize: L.point(dimension, dimension, true),
  });
};

/** Minimum distance (meters) the map must move before showing "Search this area" */
const BOUNDS_CHANGE_THRESHOLD_METERS = 500;

/** Debounce delay (ms) for bounds change callbacks */
const BOUNDS_CHANGE_DEBOUNCE_MS = 300;

/**
 * Component to track map bounds changes
 */
function BoundsTracker({
  onBoundsChange,
  onSearchArea,
  showButton,
}: {
  onBoundsChange?: MapContentProps['onBoundsChange'];
  onSearchArea?: MapContentProps['onSearchArea'];
  showButton?: boolean;
}) {
  const map = useMap();
  const [boundsChanged, setBoundsChanged] = useState(false);
  const [initialBounds, setInitialBounds] = useState<L.LatLngBounds | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useMapEvents({
    moveend: () => {
      // Clear any pending debounce
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Debounce the bounds change callback
      debounceTimerRef.current = setTimeout(() => {
        const bounds = map.getBounds();
        if (onBoundsChange) {
          onBoundsChange({
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest(),
          });
        }

        // Check if bounds changed significantly from initial
        if (initialBounds) {
          const centerDistance = map.getCenter().distanceTo(initialBounds.getCenter());
          if (centerDistance > BOUNDS_CHANGE_THRESHOLD_METERS) {
            setBoundsChanged(true);
          }
        }
      }, BOUNDS_CHANGE_DEBOUNCE_MS);
    },
    zoomend: () => {
      if (initialBounds) {
        setBoundsChanged(true);
      }
    },
  });

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!initialBounds) {
      setInitialBounds(map.getBounds());
    }
  }, [map, initialBounds]);

  const handleSearchArea = useCallback(() => {
    if (onSearchArea) {
      const center = map.getCenter();
      const bounds = map.getBounds();
      // Calculate radius from center to corner (approximate)
      const radius = center.distanceTo(bounds.getNorthEast()) / 1000; // km
      onSearchArea({ lat: center.lat, lng: center.lng }, Math.min(radius, 50));
    }
    setBoundsChanged(false);
    setInitialBounds(map.getBounds());
  }, [map, onSearchArea]);

  if (!showButton || !boundsChanged) return null;

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000]">
      <button
        onClick={handleSearchArea}
        className="bg-white px-4 py-2 rounded-full shadow-lg border border-gray-200 text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        Search this area
      </button>
    </div>
  );
}

/**
 * Component to fit map bounds to markers
 */
function FitBounds({ restaurants }: { restaurants: MapRestaurant[] }) {
  const map = useMap();

  useEffect(() => {
    if (restaurants.length > 0) {
      const bounds = L.latLngBounds(
        restaurants.map((r) => [r.location.lat, r.location.lng])
      );
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [map, restaurants]);

  return null;
}

/**
 * MapContent - The actual Leaflet map implementation
 *
 * This component should only be imported via dynamic() with ssr: false
 * to avoid SSR issues with Leaflet.
 */
export default function MapContent({
  restaurants,
  center = { lat: 37.7749, lng: -122.4194 }, // Default to San Francisco
  zoom = 13,
  onMarkerClick,
  onBoundsChange,
  showSearchAreaButton = false,
  onSearchArea,
  selectedRestaurantId,
  height = '400px',
}: MapContentProps) {
  const markers = useMemo(
    () =>
      restaurants.map((restaurant) => (
        <Marker
          key={restaurant.id}
          position={[restaurant.location.lat, restaurant.location.lng]}
          icon={selectedRestaurantId === restaurant.id ? selectedIcon : restaurantIcon}
          eventHandlers={{
            click: () => onMarkerClick?.(restaurant),
            keypress: (e) => {
              // Handle Enter and Space for keyboard accessibility
              if (e.originalEvent.key === 'Enter' || e.originalEvent.key === ' ') {
                e.originalEvent.preventDefault();
                onMarkerClick?.(restaurant);
              }
            },
          }}
          // Accessibility attributes
          alt={`${restaurant.name} - ${restaurant.cuisine.slice(0, 2).join(', ')} - Rating: ${restaurant.rating.toFixed(1)}`}
          title={restaurant.name}
          // Enable keyboard navigation
          keyboard={true}
        >
          <Popup>
            <div className="min-w-[200px]" role="dialog" aria-label={`Details for ${restaurant.name}`}>
              <h3 className="font-semibold text-sm">{restaurant.name}</h3>
              <p className="text-xs text-muted-foreground">
                {restaurant.cuisine.slice(0, 2).join(', ')}
              </p>
              <div className="flex items-center gap-2 mt-1 text-xs">
                <span className="text-yellow-500" aria-label={`Rating: ${restaurant.rating.toFixed(1)} out of 5`}>
                  ★ {restaurant.rating.toFixed(1)}
                </span>
                <span className="text-muted-foreground">
                  ({restaurant.reviewCount} reviews)
                </span>
              </div>
              <p className="text-xs mt-1" aria-label={`Price range: ${restaurant.priceRange} out of 4`}>
                {'$'.repeat(restaurant.priceRange)}
              </p>
            </div>
          </Popup>
        </Marker>
      )),
    [restaurants, onMarkerClick, selectedRestaurantId]
  );

  return (
    <div className="relative w-full" style={{ height }}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom={true}
        className="h-full w-full rounded-lg"
        style={{ height: '100%', width: '100%' }}
        // Accessibility: enable keyboard navigation
        keyboard={true}
        // Accessibility: allow focus on map
        tabIndex={0}
        aria-label="Restaurant map with interactive markers"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MarkerClusterGroup
          chunkedLoading
          iconCreateFunction={createClusterCustomIcon}
          maxClusterRadius={60}
          spiderfyOnMaxZoom={true}
          showCoverageOnHover={false}
        >
          {markers}
        </MarkerClusterGroup>
        {restaurants.length > 0 && <FitBounds restaurants={restaurants} />}
        <BoundsTracker
          onBoundsChange={onBoundsChange}
          onSearchArea={onSearchArea}
          showButton={showSearchAreaButton}
        />
      </MapContainer>
    </div>
  );
}
