// Mock for leaflet module
const mockBounds = {
  getNorth: jest.fn(() => 37.8),
  getSouth: jest.fn(() => 37.7),
  getEast: jest.fn(() => -122.3),
  getWest: jest.fn(() => -122.5),
  getCenter: jest.fn(() => ({
    lat: 37.75,
    lng: -122.4,
    distanceTo: jest.fn(() => 1000),
  })),
  getNorthEast: jest.fn(() => ({ lat: 37.8, lng: -122.3 })),
};

const mockMap = {
  setView: jest.fn(),
  on: jest.fn(),
  off: jest.fn(),
  remove: jest.fn(),
  getBounds: jest.fn(() => mockBounds),
  getCenter: jest.fn(() => ({
    lat: 37.75,
    lng: -122.4,
    distanceTo: jest.fn(() => 1000),
  })),
  fitBounds: jest.fn(),
  getZoom: jest.fn(() => 13),
};

// Create Icon constructor with Default property
class MockIcon {
  static Default = class DefaultIcon {
    static mergeOptions = jest.fn();
    static prototype: { _getIconUrl?: unknown } = {};
  };

  constructor() {
    // Empty constructor
  }
}

const L = {
  map: jest.fn(() => mockMap),
  marker: jest.fn(() => ({
    addTo: jest.fn().mockReturnThis(),
    on: jest.fn().mockReturnThis(),
    remove: jest.fn(),
  })),
  tileLayer: jest.fn(() => ({
    addTo: jest.fn().mockReturnThis(),
  })),
  Icon: MockIcon,
  divIcon: jest.fn(() => ({})),
  point: jest.fn((x, y) => ({ x, y })),
  latLngBounds: jest.fn(() => mockBounds),
  LatLngBounds: jest.fn(() => mockBounds),
};

module.exports = L;
module.exports.default = L;
