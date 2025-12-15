'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Filter, Plus, Eye } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { useAdminRestaurants } from '@/hooks/useAdminRestaurants';
import { AdminRestaurantSummaryDto } from '@/lib/types/restaurant';
import { RestaurantTable } from '@/components/admin/restaurant-table';

const CUISINE_OPTIONS = [
  'italian',
  'mediterranean',
  'american',
  'asian',
  'mexican',
  'french',
  'japanese',
  'chinese',
  'indian',
  'thai',
  'greek',
  'spanish',
  'vietnamese',
  'korean',
  'middle-eastern',
  'other',
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'suspended', label: 'Suspended' },
];

/**
 * Admin Restaurants List Page
 * Displays paginated list of restaurants with search, filter, and sort capabilities
 */
export default function AdminRestaurantsPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');

  const {
    restaurants,
    pagination,
    loading,
    error,
    filters,
    updateFilters,
    refetch,
  } = useAdminRestaurants();

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      updateFilters({ q: searchQuery || undefined });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, updateFilters]);

  // Handle filter changes
  const handleCuisineChange = (cuisine: string) => {
    setSelectedCuisine(cuisine);
    updateFilters({
      cuisine: cuisine ? [cuisine] : undefined,
    });
  };

  const handleStatusChange = (status: string) => {
    setSelectedStatus(status);
    updateFilters({ status: status || undefined });
  };

  const handleViewRestaurant = (restaurantId: string) => {
    router.push(`/admin/restaurants/${restaurantId}`);
  };

  const handleCreateRestaurant = () => {
    router.push('/admin/restaurants/onboarding');
  };

  const handleResumeDraft = (draftId: string) => {
    router.push(`/admin/restaurants/onboarding/${draftId}`);
  };

  const handleSort = (field: string) => {
    const currentSortBy = filters.sortBy || 'createdAt';
    const currentSortDir = filters.sortDir || 'desc';

    let newSortDir: 'asc' | 'desc' = 'desc';
    if (currentSortBy === field) {
      newSortDir = currentSortDir === 'asc' ? 'desc' : 'asc';
    }

    updateFilters({ sortBy: field, sortDir: newSortDir });
  };


  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-red-600 mb-2">Error Loading Restaurants</h3>
              <p className="text-gray-600 mb-4">{error}</p>
              <Button onClick={refetch}>Try Again</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Restaurants</h1>
          <p className="text-gray-600">Manage restaurant listings and information</p>
        </div>
        <Button onClick={handleCreateRestaurant}>
          <Plus className="h-4 w-4 mr-2" />
          Add Restaurant
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search restaurants..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Cuisine Filter */}
            <Select value={selectedCuisine} onValueChange={handleCuisineChange}>
              <SelectTrigger>
                <SelectValue placeholder="All Cuisines" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Cuisines</SelectItem>
                {CUISINE_OPTIONS.map((cuisine) => (
                  <SelectItem key={cuisine} value={cuisine}>
                    {cuisine.charAt(0).toUpperCase() + cuisine.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Status Filter */}
            <Select value={selectedStatus} onValueChange={handleStatusChange}>
              <SelectTrigger>
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Statuses</SelectItem>
                {STATUS_OPTIONS.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Clear Filters */}
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setSelectedCuisine('');
                setSelectedStatus('');
                updateFilters({});
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results Summary */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          {pagination ? (
            <>
              Showing {restaurants.length} of {pagination.total} restaurants
              {pagination.page > 1 && ` (Page ${pagination.page} of ${pagination.totalPages})`}
            </>
          ) : (
            'Loading restaurants...'
          )}
        </div>
      </div>

      {/* Restaurants Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-gray-600">Loading restaurants...</p>
              </div>
            </div>
          ) : restaurants.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="text-gray-400 mb-4">
                <Filter className="h-12 w-12 mx-auto mb-2" />
                <p className="text-lg font-medium">No restaurants found</p>
                <p className="text-sm">Try adjusting your filters or add a new restaurant</p>
              </div>
              <Button onClick={handleCreateRestaurant}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Restaurant
              </Button>
            </div>
          ) : (
            <RestaurantTable
              restaurants={restaurants}
              onViewRestaurant={handleViewRestaurant}
              sortBy={filters.sortBy}
              sortDir={filters.sortDir}
              onSort={handleSort}
            />
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Page {pagination.page} of {pagination.totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!pagination.hasPrev}
              onClick={() => updateFilters({ page: pagination.page - 1 })}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={!pagination.hasNext}
              onClick={() => updateFilters({ page: pagination.page + 1 })}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
