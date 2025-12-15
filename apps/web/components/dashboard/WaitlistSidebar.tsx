'use client';

import { Users, Plus, Clock, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useRealtimeWaitlist } from '@/hooks/useRealtimeWaitlist';
import { useTableSelection } from '@/hooks/useTableSelection';

import { AddToWaitlistDialog } from './AddToWaitlistDialog';
import { TableSelectionDialog } from './TableSelectionDialog';
import { WaitlistEntry } from './WaitlistEntry';

import { ScrollArea } from '@/components/ui/scroll-area';



interface WaitlistSidebarProps {
  restaurantId: string;
  accessToken: string;
  onWaitlistEntrySelect?: (entryId: string) => void;
}

export function WaitlistSidebar({
  restaurantId,
  accessToken,
  onWaitlistEntrySelect,
}: WaitlistSidebarProps) {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [seatingEntry, setSeatingEntry] = useState<{
    id: string;
    partySize: number;
  } | null>(null);

  const {
    waitlist,
    loading,
    error,
    addToWaitlist,
    updateWaitlistEntry,
    removeFromWaitlist,
    seatFromWaitlist,
  } = useRealtimeWaitlist(restaurantId, accessToken);

  const {
    availableTables,
    isLoading: tablesLoading,
    hasError: tablesError,
    error: tablesErrorMessage,
    getTablesForPartySize,
    updateQuery,
  } = useTableSelection(restaurantId, accessToken, !!seatingEntry);

  const handleEntrySelect = (entryId: string) => {
    setSelectedEntryId(entryId);
    onWaitlistEntrySelect?.(entryId);
  };

  const handleAddEntry = async (data: {
    guestName: string;
    partySize: number;
    phoneNumber?: string;
    email?: string;
    notes?: string;
  }) => {
    try {
      await addToWaitlist(data);
      setShowAddDialog(false);
      toast.success('Guest added to waitlist successfully');
    } catch (error) {
      console.error('Failed to add to waitlist:', error);
      toast.error('Failed to add guest to waitlist', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    }
  };

  const handleNotifyGuest = async (entryId: string) => {
    try {
      await updateWaitlistEntry(entryId, { status: 'notified' });
    } catch (error) {
      console.error('Failed to notify guest:', error);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    if (confirm('Are you sure you want to remove this guest from the waitlist?')) {
      try {
        await removeFromWaitlist(entryId);
      } catch (error) {
        console.error('Failed to remove from waitlist:', error);
      }
    }
  };

  const handleSeatGuest = (entryId: string) => {
    const entry = waitlist.find(w => w.id === entryId);
    if (entry) {
      setSeatingEntry({ id: entryId, partySize: entry.partySize });
      // Update query to filter tables for this party size
      updateQuery({ partySize: entry.partySize });
    }
  };

  const handleConfirmSeating = async (entryId: string, tableId: string) => {
    try {
      await seatFromWaitlist(entryId, tableId);
      setSeatingEntry(null);
      toast.success('Guest seated successfully');
    } catch (error: any) {
      toast.error('Failed to seat guest', {
        description: error.message || 'Please try again',
      });
    }
  };

  // Separate active and completed entries
  const activeEntries = waitlist.filter(entry =>
    entry.status === 'waiting' || entry.status === 'notified'
  );
  const completedEntries = waitlist.filter(entry =>
    entry.status === 'seated' || entry.status === 'left'
  );

  return (
    <>
      <Card className="w-80 h-full flex flex-col">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Waitlist
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {activeEntries.length} waiting
              </Badge>
              <Button
                size="sm"
                onClick={() => setShowAddDialog(true)}
                className="h-8 w-8 p-0"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {activeEntries.length > 0 && (
            <div className="text-sm text-muted-foreground">
              Next estimated wait: {activeEntries[0]?.estimatedWaitMinutes || 0} min
            </div>
          )}
        </CardHeader>

        <CardContent className="flex-1 p-0">
          {error && (
            <div className="p-4 flex items-center gap-2 text-sm text-red-600">
              <AlertCircle className="h-4 w-4" />
              Failed to load waitlist
            </div>
          )}

          {loading && !waitlist.length ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading waitlist...</div>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <div className="p-4 space-y-3">
                {/* Active entries */}
                {activeEntries.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Active ({activeEntries.length})
                    </h4>
                    <div className="space-y-2">
                      {activeEntries.map((entry) => (
                        <WaitlistEntry
                          key={entry.id}
                          entry={entry}
                          isSelected={entry.id === selectedEntryId}
                          onSelect={() => handleEntrySelect(entry.id)}
                          onNotify={() => handleNotifyGuest(entry.id)}
                          onRemove={() => handleRemoveEntry(entry.id)}
                          onSeat={handleSeatGuest}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Completed entries */}
                {completedEntries.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2 text-muted-foreground">
                      Completed ({completedEntries.length})
                    </h4>
                    <div className="space-y-2">
                      {completedEntries.slice(0, 5).map((entry) => (
                        <WaitlistEntry
                          key={entry.id}
                          entry={entry}
                          isSelected={false}
                          onSelect={() => {}}
                          readonly
                        />
                      ))}
                      {completedEntries.length > 5 && (
                        <div className="text-xs text-muted-foreground text-center py-2">
                          +{completedEntries.length - 5} more completed
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Empty state */}
                {waitlist.length === 0 && !loading && (
                  <div className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <div className="text-muted-foreground">No guests in waitlist</div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setShowAddDialog(true)}
                    >
                      Add First Guest
                    </Button>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <AddToWaitlistDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onSubmit={handleAddEntry}
      />

      <TableSelectionDialog
        open={!!seatingEntry}
        onOpenChange={(open) => !open && setSeatingEntry(null)}
        waitlistEntryId={seatingEntry?.id || ''}
        partySize={seatingEntry?.partySize || 0}
        restaurantId={restaurantId}
        availableTables={availableTables}
        isLoading={tablesLoading}
        hasError={tablesError}
        errorMessage={tablesErrorMessage}
        onConfirm={handleConfirmSeating}
      />
    </>
  );
}
