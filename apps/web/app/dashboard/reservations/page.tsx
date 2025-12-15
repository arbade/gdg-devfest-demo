'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, Filter, Search, Clock, Users, Phone, Hash, MoreHorizontal, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useState, useMemo } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useRealtimeReservations } from '@/hooks/useRealtimeReservations';
import { ReservationListItem, ReservationListQuery, getReservationList, updateReservationStatus, markAsSeated } from '@/lib/api/dashboard';
import { useAuth } from '@/lib/auth/auth-context';


const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  seated: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

const timeRangeOptions = [
  { value: 'all', label: 'All Times' },
  { value: 'morning', label: 'Morning (6-12)' },
  { value: 'afternoon', label: 'Afternoon (12-18)' },
  { value: 'evening', label: 'Evening (18-24)' },
];

const statusOptions = [
  { value: 'all', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'seated', label: 'Seated' },
  { value: 'cancelled', label: 'Cancelled' },
];

type SortField = 'slotStart' | 'guestName' | 'partySize' | 'status' | 'tableNumber';
type SortDirection = 'asc' | 'desc';

export default function ReservationListPage() {
  const { accessToken } = useAuth();

  const [query, setQuery] = useState<ReservationListQuery>({
    date: format(new Date(), 'yyyy-MM-dd'), // Default to today
    status: undefined,
    timeRange: 'all',
    search: '',
    page: 1,
    limit: 20,
  });

  const [sortField, setSortField] = useState<SortField>('slotStart');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState<Set<string>>(new Set());

  const queryClient = useQueryClient();

  // Mutation for updating reservation status
  const updateStatusMutation = useMutation({
    mutationFn: ({ reservationId, action, reason }: { reservationId: string; action: 'confirm' | 'reject'; reason?: string }) =>
      updateReservationStatus(reservationId, { action, reason }, accessToken || undefined),
    onSuccess: (updatedReservation) => {
      // Invalidate all reservation list queries to ensure consistency across all views
      queryClient.invalidateQueries({ queryKey: ['reservations'] });

      toast.success(`Reservation ${updatedReservation.status === 'confirmed' ? 'confirmed' : 'rejected'} successfully`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to update reservation: ${error.message}`);
    },
  });

  const handleReservationUpdate = (reservationId: string, action: string) => {
    setRecentlyUpdatedIds(prev => new Set([...prev, reservationId]));
    // Remove from recently updated after 5 seconds
    setTimeout(() => {
      setRecentlyUpdatedIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(reservationId);
        return newSet;
      });
    }, 5000);
  };

  const { data: result, loading, error, isConnected, refetch } = useRealtimeReservations({
    query,
    accessToken: accessToken || undefined,
    pollingInterval: 30000, // 30 seconds fallback
    enabled: !!accessToken,
    onReservationUpdate: handleReservationUpdate,
  });

  const reservations = result?.data || [];
  const pagination = result?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 };

  // Sort reservations on frontend
  const sortedReservations = useMemo(() => {
    return [...reservations].sort((a, b) => {
      let aValue: any = a[sortField];
      let bValue: any = b[sortField];

      // Handle special cases
      if (sortField === 'slotStart') {
        aValue = new Date(aValue);
        bValue = new Date(bValue);
      } else if (sortField === 'tableNumber') {
        aValue = a.tableNumber ? parseInt(a.tableNumber) : 0;
        bValue = b.tableNumber ? parseInt(b.tableNumber) : 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [reservations, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleConfirmReservation = (reservation: ReservationListItem) => {
    updateStatusMutation.mutate({
      reservationId: reservation.id,
      action: 'confirm',
    });
  };

  const handleRejectReservation = (reservation: ReservationListItem, reason?: string) => {
    updateStatusMutation.mutate({
      reservationId: reservation.id,
      action: 'reject',
      reason,
    });
  };

  // Mutation for marking reservation as seated
  const markAsSeatedMutation = useMutation({
    mutationFn: ({ reservationId, tableId }: { reservationId: string; tableId?: string }) =>
      markAsSeated(reservationId, { tableId }, accessToken || undefined),
    onSuccess: (updatedReservation) => {
      // Update the local cache
      queryClient.setQueryData(['reservations', query], (oldData: any) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          data: oldData.data.map((res: ReservationListItem) =>
            res.id === updatedReservation.id ? updatedReservation : res
          ),
        };
      });

      toast.success(`Reservation marked as seated successfully`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to mark as seated: ${error.message}`);
    },
  });

  const handleMarkAsSeated = (reservation: ReservationListItem) => {
    // For now, just mark as seated without table selection
    // TODO: Add table selection dialog
    markAsSeatedMutation.mutate({
      reservationId: reservation.id,
    });
  };

  const handleFilterChange = (key: keyof ReservationListQuery, value: any) => {
    setQuery(prev => ({
      ...prev,
      [key]: value === 'all' ? undefined : value,
      page: 1, // Reset to first page when filters change
    }));
  };

  const handlePageChange = (newPage: number) => {
    setQuery(prev => ({ ...prev, page: newPage }));
  };

  const formatTime = (dateString: string) => {
    return format(new Date(dateString), 'h:mm a');
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'MMM d, yyyy');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Reservations</h1>
          <p className="text-muted-foreground">Manage your restaurant's reservations</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-2 py-1 rounded-md text-xs ${
            isConnected
              ? 'bg-green-100 text-green-700 border border-green-200'
              : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
          }`}>
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-yellow-500'}`} />
            {isConnected ? 'Live' : 'Offline'}
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Date Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Date</label>
              <Input
                type="date"
                value={query.date || ''}
                onChange={(e) => handleFilterChange('date', e.target.value)}
                className="w-full"
              />
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select
                value={query.status || 'all'}
                onValueChange={(value) => handleFilterChange('status', value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Time Range Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Time Range</label>
              <Select
                value={query.timeRange || 'all'}
                onValueChange={(value) => handleFilterChange('timeRange', value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {timeRangeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Search */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Name, phone, or code..."
                  value={query.search || ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reservations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Reservations ({pagination.total})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton className="h-12 w-12 rounded-lg" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-6 w-16" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={refetch} variant="outline">
                Try Again
              </Button>
            </div>
          ) : reservations.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No reservations found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 font-medium hover:bg-transparent"
                        onClick={() => handleSort('slotStart')}
                      >
                        Time
                        {sortField === 'slotStart' && (
                          sortDirection === 'asc' ?
                            <ArrowUp className="ml-1 h-3 w-3" /> :
                            <ArrowDown className="ml-1 h-3 w-3" />
                        )}
                        {sortField !== 'slotStart' && <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />}
                      </Button>
                    </TableHead>
                    <TableHead>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 font-medium hover:bg-transparent"
                        onClick={() => handleSort('guestName')}
                      >
                        Guest
                        {sortField === 'guestName' && (
                          sortDirection === 'asc' ?
                            <ArrowUp className="ml-1 h-3 w-3" /> :
                            <ArrowDown className="ml-1 h-3 w-3" />
                        )}
                        {sortField !== 'guestName' && <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />}
                      </Button>
                    </TableHead>
                    <TableHead>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 font-medium hover:bg-transparent"
                        onClick={() => handleSort('partySize')}
                      >
                        Party
                        {sortField === 'partySize' && (
                          sortDirection === 'asc' ?
                            <ArrowUp className="ml-1 h-3 w-3" /> :
                            <ArrowDown className="ml-1 h-3 w-3" />
                        )}
                        {sortField !== 'partySize' && <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />}
                      </Button>
                    </TableHead>
                    <TableHead>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 font-medium hover:bg-transparent"
                        onClick={() => handleSort('tableNumber')}
                      >
                        Table
                        {sortField === 'tableNumber' && (
                          sortDirection === 'asc' ?
                            <ArrowUp className="ml-1 h-3 w-3" /> :
                            <ArrowDown className="ml-1 h-3 w-3" />
                        )}
                        {sortField !== 'tableNumber' && <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />}
                      </Button>
                    </TableHead>
                    <TableHead>
                      <Button
                        variant="ghost"
                        className="h-auto p-0 font-medium hover:bg-transparent"
                        onClick={() => handleSort('status')}
                      >
                        Status
                        {sortField === 'status' && (
                          sortDirection === 'asc' ?
                            <ArrowUp className="ml-1 h-3 w-3" /> :
                            <ArrowDown className="ml-1 h-3 w-3" />
                        )}
                        {sortField !== 'status' && <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />}
                      </Button>
                    </TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedReservations.map((reservation) => (
                    <TableRow
                      key={reservation.id}
                      className={recentlyUpdatedIds.has(reservation.id) ? 'bg-blue-50 animate-pulse' : ''}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">{formatTime(reservation.slotStart)}</div>
                            <div className="text-xs text-muted-foreground">
                              {formatDate(reservation.slotStart)}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{reservation.guestName}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            <Hash className="h-3 w-3" />
                            {reservation.confirmationCode}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          {reservation.partySize}
                        </div>
                      </TableCell>
                      <TableCell>
                        {reservation.tableNumber ? (
                          <Badge variant="outline">{reservation.tableNumber}</Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={statusColors[reservation.status]}
                          variant="outline"
                        >
                          {reservation.status.charAt(0).toUpperCase() + reservation.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{reservation.guestPhone}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {reservation.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                onClick={() => handleConfirmReservation(reservation)}
                                disabled={updateStatusMutation.isPending}
                                className="bg-green-600 hover:bg-green-700 text-white"
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  'Confirm'
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  const reason = window.prompt('Reason for rejection (optional):');
                                  handleRejectReservation(reservation, reason || undefined);
                                }}
                                disabled={updateStatusMutation.isPending}
                              >
                                {updateStatusMutation.isPending ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  'Reject'
                                )}
                              </Button>
                            </>
                          )}
                          {reservation.status === 'confirmed' && (
                            <Button
                              size="sm"
                              onClick={() => handleMarkAsSeated(reservation)}
                              disabled={markAsSeatedMutation.isPending}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              {markAsSeatedMutation.isPending ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                'Seat'
                              )}
                            </Button>
                          )}
                          {reservation.status === 'seated' && (
                            <span className="text-sm text-muted-foreground">
                              Seated
                            </span>
                          )}
                          {reservation.status === 'cancelled' && (
                            <span className="text-sm text-muted-foreground">
                              Cancelled
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                    {pagination.total} reservations
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page >= pagination.totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
