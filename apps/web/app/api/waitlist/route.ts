import { NextRequest, NextResponse } from 'next/server';

import { getWaitlist, addToWaitlist } from '@/lib/api/waitlist';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accessToken = authHeader.substring(7);
    const waitlist = await getWaitlist(accessToken);

    return NextResponse.json(waitlist);
  } catch (error) {
    console.error('Waitlist API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch waitlist' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accessToken = authHeader.substring(7);
    const body = await request.json();

    const result = await addToWaitlist(body, accessToken);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Add to waitlist API error:', error);
    return NextResponse.json(
      { error: 'Failed to add to waitlist' },
      { status: 500 }
    );
  }
}
