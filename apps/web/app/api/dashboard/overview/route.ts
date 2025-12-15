import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Validate request method
    if (request.method !== 'GET') {
      return NextResponse.json(
        { error: 'Method not allowed' },
        { status: 405 }
      );
    }

    // Validate authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401 }
      );
    }

    if (!authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Invalid authorization header format' },
        { status: 401 }
      );
    }

    // Extract and validate token
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    if (!token || token.length < 10) { // Basic token length validation
      return NextResponse.json(
        { error: 'Invalid access token' },
        { status: 401 }
      );
    }

    // Validate environment configuration
    const backendUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!backendUrl) {
      console.error('NEXT_PUBLIC_API_URL environment variable not configured');
      return NextResponse.json(
        { error: 'Service configuration error' },
        { status: 500 }
      );
    }

    // Validate backend URL format
    try {
      new URL(backendUrl);
    } catch {
      console.error('Invalid NEXT_PUBLIC_API_URL format:', backendUrl);
      return NextResponse.json(
        { error: 'Service configuration error' },
        { status: 500 }
      );
    }

    // Set timeout for backend request (30 seconds)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(`${backendUrl}/api/v1/reservations/dashboard/overview`, {
      method: 'GET',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
        'User-Agent': 'Restaurant-Dashboard-Web/1.0',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      // Log backend errors for debugging
      const errorData = await response.json().catch(() => ({}));
      console.error('Backend service error:', {
        status: response.status,
        statusText: response.statusText,
        error: errorData,
        url: `${backendUrl}/api/v1/reservations/dashboard/overview`,
      });

      // Return appropriate error based on status code
      if (response.status === 401) {
        return NextResponse.json(
          { error: 'Authentication failed' },
          { status: 401 }
        );
      } else if (response.status === 403) {
        return NextResponse.json(
          { error: 'Access denied' },
          { status: 403 }
        );
      } else if (response.status === 429) {
        return NextResponse.json(
          { error: 'Too many requests' },
          { status: 429 }
        );
      } else {
        return NextResponse.json(
          { error: errorData.message || 'Backend service error' },
          { status: response.status }
        );
      }
    }

    const data = await response.json();

    // Validate response structure
    if (!data || typeof data !== 'object') {
      console.error('Invalid response structure from backend');
      return NextResponse.json(
        { error: 'Invalid response from service' },
        { status: 502 }
      );
    }

    // Add cache control headers for dashboard data
    const responseHeaders = new Headers();
    responseHeaders.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    responseHeaders.set('Pragma', 'no-cache');
    responseHeaders.set('Expires', '0');

    return NextResponse.json(data, {
      headers: responseHeaders,
    });
  } catch (error) {
    // Handle different error types
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        console.error('Dashboard API request timeout');
        return NextResponse.json(
          { error: 'Request timeout' },
          { status: 504 }
        );
      }

      console.error('Dashboard API error:', error.message);
    } else {
      console.error('Unknown dashboard API error:', error);
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
