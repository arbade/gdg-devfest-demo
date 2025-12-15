import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { WaitlistEntryDto } from '@repo/shared-types';

interface UseRealtimeWaitlistOptions {
  restaurantId: string;
  accessToken?: string;
  enabled?: boolean;
}

export function useRealtimeWaitlist(
  restaurantId: string,
  accessToken?: string,
  options: UseRealtimeWaitlistOptions = {}
) {
  const { enabled = true } = options;
  const queryClient = useQueryClient();

  // Fetch waitlist
  const {
    data: waitlist = [],
    isLoading: loading,
    error,
    refetch,
  } = useQuery<WaitlistEntryDto[]>({
    queryKey: ['waitlist', restaurantId],
    queryFn: async () => {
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
    },
    enabled: enabled && !!accessToken,
    refetchInterval: 30000, // Refetch every 30 seconds as fallback
  });

  // Add to waitlist mutation
  const addToWaitlistMutation = useMutation({
    mutationFn: async (data: {
      guestName: string;
      partySize: number;
      phoneNumber?: string;
      email?: string;
      notes?: string;
    }) => {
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
        throw new Error(errorData.message || 'Failed to add to waitlist');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist', restaurantId] });
    },
  });

  // Update waitlist entry mutation
  const updateWaitlistEntryMutation = useMutation({
    mutationFn: async ({
      entryId,
      data,
    }: {
      entryId: string;
      data: Partial<WaitlistEntryDto>;
    }) => {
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
        throw new Error(errorData.message || errorData.error || 'Failed to update waitlist entry');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist', restaurantId] });
    },
    onError: (error: Error) => {
      console.error('Update waitlist entry error:', error);
    },
  });

  // Remove from waitlist mutation
  const removeFromWaitlistMutation = useMutation({
    mutationFn: async (entryId: string) => {
      if (!accessToken) throw new Error('No access token');

      const response = await fetch(`/api/waitlist/${entryId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to remove from waitlist');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist', restaurantId] });
    },
  });

  // Seat from waitlist mutation
  const seatFromWaitlistMutation = useMutation({
    mutationFn: async ({ entryId, tableId }: { entryId: string; tableId: string }) => {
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
        throw new Error(errorData.message || 'Failed to seat from waitlist');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist', restaurantId] });
      queryClient.invalidateQueries({ queryKey: ['floorMap'] });
    },
    onError: (error: Error) => {
      console.error('Seat from waitlist error:', error);
    },
  });

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!enabled || !accessToken) return;

    // TODO: Implement WebSocket connection for real-time waitlist updates
    // For now, rely on polling with refetchInterval

    return () => {
      // Cleanup WebSocket connection
    };
  }, [restaurantId, accessToken, enabled]);

  const addToWaitlist = useCallback(
    (data: Parameters<typeof addToWaitlistMutation.mutateAsync>[0]) =>
      addToWaitlistMutation.mutateAsync(data),
    [addToWaitlistMutation]
  );

  const updateWaitlistEntry = useCallback(
    (entryId: string, data: Partial<WaitlistEntryDto>) =>
      updateWaitlistEntryMutation.mutateAsync({ entryId, data }),
    [updateWaitlistEntryMutation]
  );

  const removeFromWaitlist = useCallback(
    (entryId: string) => removeFromWaitlistMutation.mutateAsync(entryId),
    [removeFromWaitlistMutation]
  );

  const seatFromWaitlist = useCallback(
    (entryId: string, tableId: string) =>
      seatFromWaitlistMutation.mutateAsync({ entryId, tableId }),
    [seatFromWaitlistMutation]
  );

  return {
    waitlist,
    loading,
    error,
    refetch,
    addToWaitlist,
    updateWaitlistEntry,
    removeFromWaitlist,
    seatFromWaitlist,
    // Mutation states
    isAdding: addToWaitlistMutation.isPending,
    isUpdating: updateWaitlistEntryMutation.isPending,
    isRemoving: removeFromWaitlistMutation.isPending,
    isSeating: seatFromWaitlistMutation.isPending,
  };
}
