/**
 * Event payload for table status changed
 */
export interface TableStatusChangedPayload {
  tableId: string;
  restaurantId: string;
  previousStatus: string;
  newStatus: string;
  staffId: string;
}

/**
 * Table status changed event
 */
export interface TableStatusChangedEvent {
  type: 'TableStatusChanged';
  timestamp: string;
  payload: TableStatusChangedPayload;
}

/**
 * Create a TableStatusChanged event
 */
export function createTableStatusChangedEvent(
  payload: TableStatusChangedPayload,
): TableStatusChangedEvent {
  return {
    type: 'TableStatusChanged',
    timestamp: new Date().toISOString(),
    payload,
  };
}
