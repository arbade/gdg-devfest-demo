'use client';

import { Users, Clock, AlertTriangle, TrendingUp, Plus } from 'lucide-react';
import { useState } from 'react';

import { ManualBookingModal } from '@/components/dashboard/ManualBookingModal';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useRealtimeDashboard } from '@/hooks/useRealtimeDashboard';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useAuth } from '@/lib/auth/auth-context';


export default function DashboardPage() {
  const { accessToken, user } = useAuth();
  const [isManualBookingOpen, setIsManualBookingOpen] = useState(false);

  // Get restaurant ID from staff user
  const restaurantId = user?.restaurantIds?.[0];

  // WebSocket connection for real-time updates
  const { connectionStatus } = useWebSocket({
    enabled: !!accessToken && !!restaurantId,
  });

  const { data: overview, loading, error, isConnected, refetch } = useRealtimeDashboard({
    accessToken: accessToken || undefined,
    pollingInterval: 30000, // 30 seconds fallback
    enabled: !!accessToken,
  });

  if (loading && !overview) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <div className="text-center">
              <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-red-700 mb-2">Error Loading Dashboard</h3>
              <p className="text-gray-600">{error}</p>
              <button
                onClick={refetch}
                className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Retry
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-gray-600 mt-2">Real-time overview of your restaurant</p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsManualBookingOpen(true)}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
            disabled={!restaurantId}
          >
            <Plus className="h-4 w-4 mr-2" />
            New Booking
          </button>

          {/* Connection Status Indicator */}
          <div className="flex items-center space-x-1">
            <div className={`w-3 h-3 rounded-full ${
              connectionStatus.isConnected ? 'bg-green-500' :
              connectionStatus.isConnecting ? 'bg-yellow-500 animate-pulse' :
              'bg-red-500'
            }`} />
            <span className="text-sm text-gray-600">
              {connectionStatus.isConnected ? 'Real-time' :
               connectionStatus.isConnecting ? 'Connecting...' :
               'Polling'}
            </span>
            {connectionStatus.connectionAttempts > 1 && (
              <Badge variant="outline" className="text-xs">
                {connectionStatus.connectionAttempts} attempts
              </Badge>
            )}
          </div>

          <button
            onClick={refetch}
            className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Alerts */}
      {overview?.alerts && overview.alerts.length > 0 && (
        <div className="mb-6">
          {overview.alerts.map((alert) => (
            <Card key={alert.id} className={`border-l-4 ${
              alert.severity === 'high' ? 'border-l-red-500 bg-red-50' :
              alert.severity === 'medium' ? 'border-l-yellow-500 bg-yellow-50' :
              'border-l-blue-500 bg-blue-50'
            }`}>
              <CardContent className="flex items-center p-4">
                <AlertTriangle className={`h-5 w-5 mr-3 ${
                  alert.severity === 'high' ? 'text-red-500' :
                  alert.severity === 'medium' ? 'text-yellow-500' :
                  'text-blue-500'
                }`} />
                <span className="font-medium">{alert.message}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <MetricCard
          title="Current Covers"
          value={overview?.currentCovers || 0}
          icon={<Users className="h-8 w-8" />}
          color="blue"
        />
        <MetricCard
          title="Pending Reservations"
          value={overview?.pendingReservations || 0}
          icon={<Clock className="h-8 w-8" />}
          color="yellow"
        />
        <MetricCard
          title="Waitlist"
          value={overview?.waitlistCount || 0}
          icon={<Users className="h-8 w-8" />}
          color="purple"
        />
        <MetricCard
          title="Utilization"
          value={`${overview?.keyMetrics.utilizationRate || 0}%`}
          icon={<TrendingUp className="h-8 w-8" />}
          color="green"
        />
      </div>

      {/* Next Arrivals */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Next Arrivals (2 hours)</CardTitle>
        </CardHeader>
        <CardContent>
          {overview?.nextArrivals && overview.nextArrivals.length > 0 ? (
            <div className="space-y-4">
              {overview.nextArrivals.map((arrival) => (
                <div key={arrival.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={`w-3 h-3 rounded-full ${
                      arrival.priority === 'high' ? 'bg-red-500' :
                      arrival.priority === 'medium' ? 'bg-yellow-500' :
                      'bg-green-500'
                    }`} />
                    <div>
                      <p className="font-medium">{arrival.customerName}</p>
                      <p className="text-sm text-gray-600">
                        {new Date(arrival.time).toLocaleTimeString()} • Party of {arrival.partySize}
                        {arrival.tableId && ` • Table ${arrival.tableId}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {arrival.isOverdue && (
                      <Badge variant="destructive">Overdue</Badge>
                    )}
                    <Badge variant={
                      arrival.status === 'confirmed' ? 'default' :
                      arrival.status === 'pending' ? 'secondary' :
                      'outline'
                    }>
                      {arrival.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No upcoming arrivals in the next 2 hours</p>
          )}
        </CardContent>
      </Card>

      {/* Additional Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Today&apos;s Reservations</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{overview?.keyMetrics.totalReservationsToday || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Average Party Size</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{overview?.keyMetrics.averagePartySize.toFixed(1) || '0'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">No-Show Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{overview?.keyMetrics.noShowRate || 0}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Manual Booking Modal */}
      {restaurantId && (
        <ManualBookingModal
          isOpen={isManualBookingOpen}
          onClose={() => setIsManualBookingOpen(false)}
          onSuccess={(reservation) => {
            // Refresh dashboard data to show the new reservation
            refetch();
            setIsManualBookingOpen(false);
          }}
          restaurantId={restaurantId}
        />
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
  color
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: 'blue' | 'yellow' | 'purple' | 'green';
}) {
  const colorClasses = {
    blue: 'bg-blue-500',
    yellow: 'bg-yellow-500',
    purple: 'bg-purple-500',
    green: 'bg-green-500',
  };

  return (
    <Card>
      <CardContent className="flex items-center p-6">
        <div className={`p-3 rounded-full ${colorClasses[color]} text-white mr-4`}>
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="flex items-center p-6">
              <Skeleton className="h-12 w-12 rounded-full mr-4" />
              <div>
                <Skeleton className="h-4 w-20 mb-2" />
                <Skeleton className="h-8 w-12" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-8">
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
