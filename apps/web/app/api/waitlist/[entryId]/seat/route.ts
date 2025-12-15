import { NextRequest, NextResponse } from 'next/server';

import { seatFromWaitlist } from '@/lib/api/waitlist';

export async function PUT(
  request: NextRequest,
  { params }: { params: { entryId: string } }
) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accessToken = authHeader.substring(7);
    const body = await request.json();

    if (!body.tableId) {
      return NextResponse.json(
        { error: 'Table ID is required' },
        { status: 400 }
      );
    }

    const result = await seatFromWaitlist(params.entryId, body.tableId, accessToken);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Seat from waitlist API error:', error);
    return NextResponse.json(
      { error: 'Failed to seat from waitlist' },
      { status: 500 }
    );
  }
}
