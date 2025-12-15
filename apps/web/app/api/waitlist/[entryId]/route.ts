import { NextRequest, NextResponse } from 'next/server';

import { updateWaitlistEntry, removeFromWaitlist } from '@/lib/api/waitlist';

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

    const result = await updateWaitlistEntry(params.entryId, body, accessToken);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Update waitlist entry API error:', error);
    return NextResponse.json(
      { error: 'Failed to update waitlist entry' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { entryId: string } }
) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accessToken = authHeader.substring(7);

    await removeFromWaitlist(params.entryId, accessToken);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Remove from waitlist API error:', error);
    return NextResponse.json(
      { error: 'Failed to remove from waitlist' },
      { status: 500 }
    );
  }
}
