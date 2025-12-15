import { NextRequest, NextResponse } from 'next/server';

const RESTAURANT_SERVICE_URL = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:3003';

/**
 * GET /api/admin/restaurants/drafts/[id]
 * Get a draft restaurant by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = request.headers.get('authorization');

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching draft restaurant:', error);
    return NextResponse.json(
      { message: 'Failed to fetch draft restaurant' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/restaurants/drafts/[id]
 * Update a draft restaurant
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = request.headers.get('authorization');
    const body = await request.json();

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating draft restaurant:', error);
    return NextResponse.json(
      { message: 'Failed to update draft restaurant' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/restaurants/drafts/[id]
 * Delete a draft restaurant
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = request.headers.get('authorization');

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader && { Authorization: authHeader }),
      },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return NextResponse.json(data, { status: response.status });
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Error deleting draft restaurant:', error);
    return NextResponse.json(
      { message: 'Failed to delete draft restaurant' },
      { status: 500 }
    );
  }
}

