'use client';

import { DndContext, DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { Reservation } from '@repo/shared-types';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { FloorMap } from '@/components/dashboard/FloorMap';
import { ReservationSidebar } from '@/components/dashboard/ReservationSidebar';
import { WaitlistSidebar } from '@/components/dashboard/WaitlistSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFloorMap } from '@/hooks/useFloorMap';
import { markAsSeated } from '@/lib/api/dashboard';
import { useAuth } from '@/lib/auth/auth-context';

export default function FloorMapPage() {
  const { accessToken } = useAuth();
  const { floorMapData, isLoading, error, refetch } = useFloorMap(accessToken || undefined);
  const [draggedReservation, setDraggedReservation] = useState<Reservation | null>(null);
  const [isSeatingInProgress, setIsSeatingInProgress] = useState(false);

  const handleTableClick = (table: any) => {
    // For now, just show table info. In the future, this could open a modal
    // with table details or allow status changes
    toast.info(`${table.name} - ${table.capacity} seats`, {
      description: table.currentReservation
        ? `Occupied by ${table.currentReservation.guestName} (Party of ${table.currentReservation.partySize})`
        : `Status: ${table.status}`,
    });
  };

  const handleTableStatusChange = (tableId: string, newStatus: string) => {
    // Update local state for immediate visual feedback
    if (floorMapData) {
      const updatedTables = floorMapData.tables.map(table =>
        table.id === tableId
          ? { ...table, status: newStatus as any }
          : table
      );
      // Trigger a refetch to get fresh data from server
      refetch();
    }
  };

  const handleDragStart = (reservation: Reservation) => {
    setDraggedReservation(reservation);
    toast.info(`Dragging reservation for ${reservation.guestName}`, {
      description: `Party of ${reservation.partySize} at ${reservation.slotStart ? new Date(reservation.slotStart).toLocaleTimeString() : 'TBD'}`,
    });
  };

  // Track seating analytics
  const trackSeatingAnalytics = (reservation: Reservation, tableId: string, success: boolean) => {
    // This would integrate with your analytics service
    console.log('Seating analytics:', {
      reservationId: reservation.id,
      guestName: reservation.guestName,
      partySize: reservation.partySize,
      tableId,
      tableName: floorMapData?.tables.find(t => t.id === tableId)?.name,
      timestamp: new Date().toISOString(),
      success,
      timeToSeat: success ? Date.now() - new Date(reservation.slotStart || 0).getTime() : null,
    });

    // In a real implementation, this would send to your analytics service
    // Example: analytics.track('guest_seated', { ... });
  };

  // Debounced drag end handler to prevent rapid API calls
  const handleDragEnd = useDebouncedCallback(async (reservation: Reservation, tableId: string) => {
    if (isSeatingInProgress) return; // Prevent concurrent operations

    setDraggedReservation(null);
    setIsSeatingInProgress(true);

    // Optimistic update - immediately show success state
    const tableName = floorMapData?.tables.find(t => t.id === tableId)?.name || tableId;
    toast.loading(`Seating ${reservation.guestName} at Table ${tableName}...`, {
      id: `seating-${reservation.id}`,
    });

    try {
      // Call the API to seat the guest
      await markAsSeated(reservation.id, { tableId }, accessToken || undefined);

      // Track successful seating analytics
      trackSeatingAnalytics(reservation, tableId, true);

      toast.success(`Successfully seated ${reservation.guestName}!`, {
        id: `seating-${reservation.id}`,
        description: `Party of ${reservation.partySize} at Table ${tableName}`,
        duration: 3000,
      });

      // Refresh data to show updated state
      refetch();
    } catch (error: unknown) {
      // Track failed seating analytics
      trackSeatingAnalytics(reservation, tableId, false);

      // Rollback optimistic update by refreshing data
      refetch();

      // Show specific error message
      const errorMessage = getSeatingErrorMessage(error as Error & { code?: string; status?: number });
      toast.error('Failed to seat guest', {
        id: `seating-${reservation.id}`,
        description: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsSeatingInProgress(false);
    }
  }, 300); // 300ms debounce to prevent rapid successive calls

  // Helper function to map API errors to user-friendly messages
  const getSeatingErrorMessage = (error: Error & { code?: string; status?: number }): string => {
    const errorCode = error.code || error.status?.toString();

    switch (errorCode) {
      case '409':
      case 409:
        return 'Table is no longer available or reservation conflicts detected';
      case '403':
      case 403:
        return 'You do not have permission to seat guests at this table';
      case '404':
      case 404:
        return 'Table or reservation not found';
      case '422':
      case 422:
        return 'Invalid seating request - please check reservation status';
      case 'NETWORK_ERROR':
        return 'Network error - please check your connection and try again';
      default:
        return error.message || 'An unexpected error occurred while seating the guest';
    }
  };

  const handleRefresh = () => {
    refetch();
    toast.success('Floor map refreshed');
  };

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="flex items-center justify-center h-64">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Failed to load floor map
              </h3>
              <p className="text-gray-600 mb-4">
                There was an error loading the floor map data.
              </p>
              <Button onClick={handleRefresh} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Floor Map & Reservations</h1>
          <p className="text-gray-600 mt-1">
            Drag reservations onto tables to seat guests instantly
          </p>
        </div>
        <Button onClick={handleRefresh} variant="outline" disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {isLoading && !floorMapData ? (
        <Card>
          <CardContent className="flex items-center justify-center h-96">
            <div className="text-center">
              <RefreshCw className="h-8 w-8 mx-auto mb-4 animate-spin text-gray-400" />
              <p className="text-gray-600">Loading floor map...</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="flex gap-6">
          <div className="flex-1">
            <FloorMap
              tables={floorMapData?.tables || []}
              onTableClick={handleTableClick}
              onTableStatusChange={handleTableStatusChange}
              draggedReservation={draggedReservation}
              isSeatingInProgress={isSeatingInProgress}
              className="w-full"
            />
          </div>
          <div className="w-80">
            <WaitlistSidebar
              restaurantId="rest-1" // This should come from auth context
              accessToken={accessToken || ''}
              onWaitlistEntrySelect={(entryId) => {
                console.log('Selected waitlist entry:', entryId);
              }}
            />
          </div>
        </div>
      )}

      {/* Quick Stats */}
      {floorMapData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">
                {floorMapData.tables.filter(t => t.status === 'available').length}
              </div>
              <p className="text-sm text-gray-600">Available Tables</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">
                {floorMapData.tables.filter(t => t.status === 'occupied').length}
              </div>
              <p className="text-sm text-gray-600">Occupied Tables</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-yellow-600">
                {floorMapData.tables.filter(t => t.status === 'reserved').length}
              </div>
              <p className="text-sm text-gray-600">Reserved Tables</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-gray-600">
                {floorMapData.tables.filter(t => t.status === 'out_of_service').length}
              </div>
              <p className="text-sm text-gray-600">Out of Service</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
