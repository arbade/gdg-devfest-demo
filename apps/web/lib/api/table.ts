import { TableAvailabilityDto, TableSelectionQueryDto } from '@repo/shared-types';

export async function getAvailableTables(
  restaurantId: string,
  query: TableSelectionQueryDto = {},
  accessToken?: string
): Promise<TableAvailabilityDto[]> {
  if (!accessToken) throw new Error('No access token');

  const url = new URL(`/api/tables/available`, window.location.origin);
  url.searchParams.set('restaurantId', restaurantId);

  if (query.partySize) url.searchParams.set('partySize', query.partySize.toString());
  if (query.checkFrom) url.searchParams.set('checkFrom', query.checkFrom);
  if (query.durationMinutes) url.searchParams.set('durationMinutes', query.durationMinutes.toString());

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to fetch available tables');
  }

  return response.json();
}
