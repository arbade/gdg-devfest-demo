const RESERVATION_API_BASE =
  process.env.NEXT_PUBLIC_RESERVATION_API_URL || 'http://localhost:3005';

interface DashboardOverview {
  currentCovers: number;
  pendingReservations: number;
  waitlistCount: number;
  nextArrivals: Array<{
    id: string;
    time: string;
    partySize: number;
    customerName: string;
    tableId?: string;
    status: string;
    priority: 'high' | 'medium' | 'low';
    isOverdue: boolean;
  }>;
  keyMetrics: {
    totalReservationsToday: number;
    averagePartySize: number;
    utilizationRate: number;
    noShowRate: number;
  };
  alerts: Array<{
    id: string;
    type: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
  }>;
}

export async function getDashboardOverview(accessToken?: string): Promise<DashboardOverview> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch('/api/dashboard/overview', {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface ReservationListItem {
  id: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  slotStart: string;
  slotEnd: string;
  status: 'pending' | 'confirmed' | 'seated' | 'cancelled';
  tableId?: string;
  tableNumber?: string;
  specialRequests?: string;
  confirmationCode: string;
  restaurant: {
    id: string;
    name: string;
  };
}

export interface ReservationListQuery {
  date?: string;
  status?: 'pending' | 'confirmed' | 'seated' | 'cancelled';
  timeRange?: 'morning' | 'afternoon' | 'evening' | 'all';
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedReservationList {
  data: ReservationListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function getReservationList(
  query: ReservationListQuery = {},
  accessToken?: string
): Promise<PaginatedReservationList> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  // Build query string from query object
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, value.toString());
    }
  });

  const url = `${RESERVATION_API_BASE}/api/v1/reservations/dashboard/list${
    params.toString() ? `?${params.toString()}` : ''
  }`;

  const response = await fetch(url, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface UpdateReservationStatusRequest {
  action: 'confirm' | 'reject';
  reason?: string;
}

export interface MarkAsSeatedRequest {
  tableId?: string;
}

export async function updateReservationStatus(
  reservationId: string,
  request: UpdateReservationStatusRequest,
  accessToken?: string
): Promise<ReservationListItem> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(
    `${RESERVATION_API_BASE}/api/v1/reservations/dashboard/${reservationId}/status`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface FloorMapTable {
  id: string;
  name: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'out_of_service';
  positionX: number | null;
  positionY: number | null;
  location: string | null;
  currentReservation: {
    guestName: string;
    partySize: number;
    confirmationCode: string;
    reservationTime: string;
  } | null;
}

export interface FloorMapData {
  tables: FloorMapTable[];
}

export async function getFloorMap(accessToken?: string): Promise<FloorMapData> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${RESERVATION_API_BASE}/api/v1/restaurants/floor-map`, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface UpdateTableStatusRequest {
  status: 'available' | 'occupied' | 'reserved' | 'out_of_service';
  reason?: string;
}

export async function updateTableStatus(
  tableId: string,
  request: UpdateTableStatusRequest,
  accessToken?: string
): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(
    `${RESERVATION_API_BASE}/api/v1/reservations/dashboard/tables/${tableId}/status`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export async function markAsSeated(
  reservationId: string,
  request: MarkAsSeatedRequest = {},
  accessToken?: string
): Promise<ReservationListItem> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(
    `${RESERVATION_API_BASE}/api/v1/reservations/dashboard/${reservationId}/seat`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}
