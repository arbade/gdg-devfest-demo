import { WaitlistEntryDto } from '@repo/shared-types';

export async function getWaitlist(accessToken?: string): Promise<WaitlistEntryDto[]> {
  if (!accessToken) return [];

  const response = await fetch('/api/waitlist', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch waitlist');
  }

  return response.json();
}

export async function addToWaitlist(
  data: {
    guestName: string;
    partySize: number;
    phoneNumber?: string;
    email?: string;
    notes?: string;
  },
  accessToken?: string
): Promise<WaitlistEntryDto> {
  if (!accessToken) throw new Error('No access token');

  const response = await fetch('/api/waitlist', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to add to waitlist');
  }

  return response.json();
}

export async function updateWaitlistEntry(
  entryId: string,
  data: Partial<WaitlistEntryDto>,
  accessToken?: string
): Promise<WaitlistEntryDto> {
  if (!accessToken) throw new Error('No access token');

  const response = await fetch(`/api/waitlist/${entryId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to update waitlist entry');
  }

  return response.json();
}

export async function removeFromWaitlist(
  entryId: string,
  accessToken?: string
): Promise<void> {
  if (!accessToken) throw new Error('No access token');

  const response = await fetch(`/api/waitlist/${entryId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to remove from waitlist');
  }
}

export async function seatFromWaitlist(
  entryId: string,
  tableId: string,
  accessToken?: string
): Promise<{ waitlistEntry: WaitlistEntryDto; tableAssignment: any }> {
  if (!accessToken) throw new Error('No access token');

  const response = await fetch(`/api/waitlist/${entryId}/seat`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ tableId }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to seat from waitlist');
  }

  return response.json();
}
