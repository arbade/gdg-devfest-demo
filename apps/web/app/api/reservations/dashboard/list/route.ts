import { NextRequest, NextResponse } from 'next/server';

import { getReservationList } from '@/lib/api/dashboard';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Validate and extract query parameters
    const query: any = {};

    // Date validation
    const date = searchParams.get('date');
    if (date) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(date)) {
        return NextResponse.json(
          { error: 'Invalid date format. Use YYYY-MM-DD' },
          { status: 400 }
        );
      }
      query.date = date;
    }

    // Status validation
    const status = searchParams.get('status');
    if (status) {
      const validStatuses = ['pending', 'confirmed', 'seated', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { error: 'Invalid status. Must be one of: pending, confirmed, seated, cancelled' },
          { status: 400 }
        );
      }
      query.status = status;
    }

    // Time range validation
    const timeRange = searchParams.get('timeRange');
    if (timeRange) {
      const validTimeRanges = ['morning', 'afternoon', 'evening', 'all'];
      if (!validTimeRanges.includes(timeRange)) {
        return NextResponse.json(
          { error: 'Invalid timeRange. Must be one of: morning, afternoon, evening, all' },
          { status: 400 }
        );
      }
      query.timeRange = timeRange;
    }

    // Search validation
    const search = searchParams.get('search');
    if (search) {
      if (search.length < 2 || search.length > 50) {
        return NextResponse.json(
          { error: 'Search term must be between 2 and 50 characters' },
          { status: 400 }
        );
      }
      // Sanitize search term
      query.search = search.trim().replace(/[<>'"&]/g, '');
    }

    // Page validation
    const pageStr = searchParams.get('page');
    if (pageStr) {
      const page = parseInt(pageStr, 10);
      if (isNaN(page) || page < 1) {
        return NextResponse.json(
          { error: 'Page must be a positive integer' },
          { status: 400 }
        );
      }
      query.page = page;
    }

    // Limit validation
    const limitStr = searchParams.get('limit');
    if (limitStr) {
      const limit = parseInt(limitStr, 10);
      if (isNaN(limit) || limit < 1 || limit > 100) {
        return NextResponse.json(
          { error: 'Limit must be between 1 and 100' },
          { status: 400 }
        );
      }
      query.limit = limit;
    }

    // Get access token from Authorization header
    const authHeader = request.headers.get('authorization');
    const accessToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Call the reservation service
    const result = await getReservationList(query, accessToken);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Dashboard reservation list API error:', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error',
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
      },
      { status: 500 }
    );
  }
}
