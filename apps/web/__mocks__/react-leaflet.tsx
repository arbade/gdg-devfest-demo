// Mock for react-leaflet module
import React from 'react';

export const MapContainer = ({
  children,
  ...props
}: {
  children?: React.ReactNode;
  center?: [number, number];
  zoom?: number;
  [key: string]: unknown;
}) => (
  <div data-testid="map-container" {...props}>
    {children}
  </div>
);

export const TileLayer = (props: { url?: string; attribution?: string }) => (
  <div data-testid="tile-layer" data-url={props.url} />
);

export const Marker = ({
  children,
  position,
  eventHandlers,
  ...props
}: {
  children?: React.ReactNode;
  position?: [number, number];
  eventHandlers?: { click?: () => void };
  [key: string]: unknown;
}) => (
  <div
    data-testid="marker"
    data-position={position?.join(',')}
    onClick={eventHandlers?.click}
    {...props}
  >
    {children}
  </div>
);

export const Popup = ({ children }: { children?: React.ReactNode }) => (
  <div data-testid="popup">{children}</div>
);

const mockMap = {
  getBounds: jest.fn(() => ({
    getNorth: () => 37.8,
    getSouth: () => 37.7,
    getEast: () => -122.3,
    getWest: () => -122.5,
    getCenter: () => ({
      lat: 37.75,
      lng: -122.4,
      distanceTo: jest.fn(() => 1000),
    }),
    getNorthEast: () => ({ lat: 37.8, lng: -122.3 }),
  })),
  getCenter: jest.fn(() => ({
    lat: 37.75,
    lng: -122.4,
    distanceTo: jest.fn(() => 1000),
  })),
  fitBounds: jest.fn(),
  setView: jest.fn(),
  getZoom: jest.fn(() => 13),
};

export const useMap = () => mockMap;

export const useMapEvents = (handlers: Record<string, () => void>) => {
  // Store handlers for potential testing access
  return handlers;
};
