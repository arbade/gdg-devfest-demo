// Mock for react-leaflet-cluster module
import React from 'react';

const MarkerClusterGroup = ({ children }: { children?: React.ReactNode }) => (
  <div data-testid="marker-cluster-group">{children}</div>
);

export default MarkerClusterGroup;
