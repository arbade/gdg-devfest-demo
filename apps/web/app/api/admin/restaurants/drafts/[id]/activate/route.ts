import { NextRequest, NextResponse } from 'next/server';

const RESTAURANT_SERVICE_URL = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:3003';

/**
 * POST /api/admin/restaurants/drafts/[id]/activate
 * Activate a draft restaurant (complete onboarding)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authHeader = request.headers.get('authorization');

    const response = await fetch(`${RESTAURANT_SERVICE_URL}/restaurants/drafts/${id}/activate`, {
      method: 'POST',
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
    console.error('Error activating draft restaurant:', error);
    return NextResponse.json(
      { message: 'Failed to activate draft restaurant' },
      { status: 500 }
    );
  }
}

