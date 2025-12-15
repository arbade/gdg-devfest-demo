import { NextRequest } from 'next/server';

import { GET } from '../route';

// Mock the dashboard API
jest.mock('@/lib/api/dashboard', () => ({
  getReservationList: jest.fn(),
}));

const mockGetReservationList = require('@/lib/api/dashboard').getReservationList;

describe('/api/reservations/dashboard/list', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns reservation list successfully', async () => {
    const mockData = {
      data: [
        {
          id: 'res-1',
          guestName: 'John Doe',
          guestPhone: '+1234567890',
          partySize: 4,
          slotStart: '2024-12-15T19:00:00Z',
          slotEnd: '2024-12-15T21:00:00Z',
          status: 'confirmed',
          confirmationCode: 'ABC123',
          tableId: 'table-1',
          tableNumber: '12',
          restaurant: {
            id: 'rest-1',
            name: 'Test Restaurant',
          },
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    };

    mockGetReservationList.mockResolvedValue(mockData);

    const request = new NextRequest('http://localhost:3000/api/reservations/dashboard/list?date=2024-12-15', {
      headers: {
        authorization: 'Bearer mock-token',
      },
    });

    const response = await GET(request);
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toEqual(mockData);
    expect(mockGetReservationList).toHaveBeenCalledWith(
      { date: '2024-12-15' },
      'mock-token'
    );
  });

  it('handles query parameters correctly', async () => {
    mockGetReservationList.mockResolvedValue({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    const request = new NextRequest(
      'http://localhost:3000/api/reservations/dashboard/list?date=2024-12-15&status=confirmed&timeRange=morning&search=John&page=2&limit=10',
      {
        headers: {
          authorization: 'Bearer mock-token',
        },
      }
    );

    await GET(request);

    expect(mockGetReservationList).toHaveBeenCalledWith(
      {
        date: '2024-12-15',
        status: 'confirmed',
        timeRange: 'morning',
        search: 'John',
        page: 2,
        limit: 10,
      },
      'mock-token'
    );
  });

  it('returns 401 when no authorization header', async () => {
    const request = new NextRequest('http://localhost:3000/api/reservations/dashboard/list');

    const response = await GET(request);
    const result = await response.json();

    expect(response.status).toBe(401);
    expect(result.error).toBe('Authentication required');
  });

  it('returns 500 on API error', async () => {
    mockGetReservationList.mockRejectedValue(new Error('API Error'));

    const request = new NextRequest('http://localhost:3000/api/reservations/dashboard/list', {
      headers: {
        authorization: 'Bearer mock-token',
      },
    });

    const response = await GET(request);
    const result = await response.json();

    expect(response.status).toBe(500);
    expect(result.error).toContain('API Error');
  });
});
