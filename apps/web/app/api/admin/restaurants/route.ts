import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/admin/restaurants - Admin restaurant list
 * Proxies requests to the backend restaurant service
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Build backend URL
    const backendUrl = new URL(`${process.env.BACKEND_API_BASE || 'http://localhost:8000'}/api/v1/admin/restaurants`);

    // Copy all search params to backend URL
    searchParams.forEach((value, key) => {
      backendUrl.searchParams.set(key, value);
    });

    // Get auth token from request headers
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization required' },
        { status: 401 }
      );
    }

    // Proxy the request to backend
    const response = await fetch(backendUrl.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
        'X-Forwarded-For': request.headers.get('x-forwarded-for') || '',
        'User-Agent': request.headers.get('user-agent') || '',
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Backend error' }));
      return NextResponse.json(errorData, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Admin restaurants API proxy error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch restaurants' },
      { status: 500 }
    );
  }
}
