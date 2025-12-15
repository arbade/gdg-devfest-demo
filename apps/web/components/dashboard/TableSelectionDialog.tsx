'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { TableAvailabilityDto } from '@repo/shared-types';
import { Loader2, Users, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ScrollArea } from '@/components/ui/scroll-area';



const tableSelectionSchema = z.object({
  selectedTableId: z.string().min(1, 'Please select a table'),
});

type TableSelectionForm = z.infer<typeof tableSelectionSchema>;

interface TableSelectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  waitlistEntryId: string;
  partySize: number;
  restaurantId: string;
  availableTables: TableAvailabilityDto[];
  isLoading?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  onConfirm: (entryId: string, tableId: string) => Promise<void>;
}

export function TableSelectionDialog({
  open,
  onOpenChange,
  waitlistEntryId,
  partySize,
  restaurantId,
  availableTables,
  isLoading = false,
  hasError = false,
  errorMessage,
  onConfirm,
}: TableSelectionDialogProps) {
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<TableSelectionForm>({
    resolver: zodResolver(tableSelectionSchema),
    defaultValues: {
      selectedTableId: '',
    },
  });

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setSelectedTableId('');
      form.reset();
    }
  }, [open, form]);

  const handleSubmit = async () => {
    if (!selectedTableId) return;

    setIsSubmitting(true);
    try {
      await onConfirm(waitlistEntryId, selectedTableId);
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to seat guest:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTableSelect = (tableId: string) => {
    // Validate that the selected table can accommodate the party size
    const selectedTable = availableTables.find(t => t.id === tableId);
    if (selectedTable && selectedTable.capacity >= partySize && selectedTable.minCapacity <= partySize) {
      setSelectedTableId(tableId);
      form.setValue('selectedTableId', tableId);
    }
  };

  // Filter tables that can accommodate the party size
  const suitableTables = availableTables.filter(table =>
    table.capacity >= partySize &&
    table.minCapacity <= partySize &&
    table.isAvailable
  );

  const unavailableTables = availableTables.filter(table =>
    !table.isAvailable
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Seat Guest - Party of {partySize}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Select an available table that can accommodate {partySize} guests.
          </div>

          {hasError ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
              <div className="text-lg font-medium mb-2">Unable to Load Tables</div>
              <div className="text-sm text-muted-foreground mb-4">
                {errorMessage || 'Failed to load available tables. Please try again.'}
              </div>
              <div className="text-xs text-muted-foreground">
                You can still proceed with manual table selection if needed.
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              Loading available tables...
            </div>
          ) : (
            <ScrollArea className="max-h-[400px]">
              <div className="space-y-3">
                {/* Suitable Available Tables */}
                {suitableTables.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      Available Tables ({suitableTables.length})
                    </h4>
                    <div className="grid grid-cols-1 gap-2">
                      {suitableTables.map((table) => (
                        <Card
                          key={table.id}
                          className={cn(
                            "cursor-pointer transition-all duration-200 hover:shadow-md",
                            selectedTableId === table.id && "ring-2 ring-primary bg-primary/5"
                          )}
                          onClick={() => handleTableSelect(table.id)}
                        >
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="font-medium">{table.name}</div>
                                <Badge variant="secondary" className="text-xs">
                                  <Users className="h-3 w-3 mr-1" />
                                  {table.capacity} seats
                                </Badge>
                                {table.location && (
                                  <Badge variant="outline" className="text-xs">
                                    {table.location}
                                  </Badge>
                                )}
                              </div>
                              <CheckCircle
                                className={cn(
                                  "h-5 w-5 transition-colors",
                                  selectedTableId === table.id
                                    ? "text-primary"
                                    : "text-muted-foreground"
                                )}
                              />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* No Suitable Tables Available */}
                {suitableTables.length === 0 && !isLoading && (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 mx-auto mb-4 text-orange-500" />
                    <div className="text-lg font-medium mb-2">No Suitable Tables Available</div>
                    <div className="text-sm text-muted-foreground mb-4">
                      No tables are currently available that can accommodate {partySize} guests.
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Try reducing party size or wait for tables to become available.
                    </div>
                  </div>
                )}

                {/* Unavailable Tables (for reference) */}
                {unavailableTables.length > 0 && (
                  <div className="mt-6 pt-4 border-t">
                    <h4 className="text-sm font-medium mb-2 text-muted-foreground flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Currently Occupied ({unavailableTables.length})
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {unavailableTables.slice(0, 6).map((table) => (
                        <div
                          key={table.id}
                          className="text-xs p-2 bg-muted rounded border text-muted-foreground"
                        >
                          {table.name} - {table.unavailableReason || 'Occupied'}
                        </div>
                      ))}
                      {unavailableTables.length > 6 && (
                        <div className="text-xs p-2 bg-muted rounded border text-muted-foreground col-span-2 text-center">
                          +{unavailableTables.length - 6} more occupied tables
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedTableId || isSubmitting}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Seating Guest...' : 'Seat Guest'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
