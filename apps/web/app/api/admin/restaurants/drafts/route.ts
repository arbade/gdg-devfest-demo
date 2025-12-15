import { NextRequest, NextResponse } from 'next/server';

const RESTAURANT_SERVICE_URL = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:3003';
const REQUEST_TIMEOUT_MS = 10000; // 10 second timeout

/**
 * Create an AbortController with timeout
 */
function createTimeoutController(ms: number): { controller: AbortController; cleanup: () => void } {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), ms);
  return {
    controller,
    cleanup: () => clearTimeout(timeoutId),
  };
}

/**
 * GET /api/admin/restaurants/drafts
 * List all draft restaurants
 */
export async function GET(request: NextRequest) {
  const { controller, cleanup } = createTimeoutController(REQUEST_TIMEOUT_MS);
  
  try {
    const authHeader = request.headers.get('authorization');

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
      signal: controller.signal,
    });

    cleanup();
    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    cleanup();
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { message: 'Request timed out' },
        { status: 504 }
      );
    }
    console.error('Error fetching draft restaurants:', error);
    return NextResponse.json(
      { message: 'Failed to fetch draft restaurants' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/restaurants/drafts
 * Create a new draft restaurant
 */
export async function POST(request: NextRequest) {
  const { controller, cleanup } = createTimeoutController(REQUEST_TIMEOUT_MS);
  
  try {
    const authHeader = request.headers.get('authorization');
    const body = await request.json();

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    cleanup();
    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    cleanup();
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { message: 'Request timed out' },
        { status: 504 }
      );
    }
    console.error('Error creating draft restaurant:', error);
    return NextResponse.json(
      { message: 'Failed to create draft restaurant' },
      { status: 500 }
    );
  }
}

