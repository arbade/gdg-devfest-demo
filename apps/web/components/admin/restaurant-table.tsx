'use client';

import { Eye, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { AdminRestaurantSummaryDto } from '@/lib/types/restaurant';

interface RestaurantTableProps {
  restaurants: AdminRestaurantSummaryDto[];
  onViewRestaurant: (id: string) => void;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSort?: (field: string) => void;
}

/**
 * Restaurant Table Component for Admin Interface
 * Displays restaurant data in a sortable, filterable table
 */
export function RestaurantTable({
  restaurants,
  onViewRestaurant,
  sortBy,
  sortDir,
  onSort
}: RestaurantTableProps) {
  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'suspended':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriceRangeDisplay = (range: number) => {
    return '$'.repeat(range);
  };

  const renderSortIcon = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-4 w-4 ml-1" />;
    }
    return sortDir === 'asc'
      ? <ArrowUp className="h-4 w-4 ml-1" />
      : <ArrowDown className="h-4 w-4 ml-1" />;
  };

  const handleSort = (field: string) => {
    if (onSort) {
      onSort(field);
    }
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>
            <Button
              variant="ghost"
              onClick={() => handleSort('name')}
              className="h-auto p-0 font-semibold hover:bg-transparent"
            >
              Name
              {renderSortIcon('name')}
            </Button>
          </TableHead>
          <TableHead>Cuisine</TableHead>
          <TableHead>Price</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>
            <Button
              variant="ghost"
              onClick={() => handleSort('rating')}
              className="h-auto p-0 font-semibold hover:bg-transparent"
            >
              Rating
              {renderSortIcon('rating')}
            </Button>
          </TableHead>
          <TableHead>
            <Button
              variant="ghost"
              onClick={() => handleSort('reservationCount')}
              className="h-auto p-0 font-semibold hover:bg-transparent"
            >
              Reservations
              {renderSortIcon('reservationCount')}
            </Button>
          </TableHead>
          <TableHead>
            <Button
              variant="ghost"
              onClick={() => handleSort('createdAt')}
              className="h-auto p-0 font-semibold hover:bg-transparent"
            >
              Created
              {renderSortIcon('createdAt')}
            </Button>
          </TableHead>
          <TableHead className="w-[100px]">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {restaurants.map((restaurant) => (
          <TableRow key={restaurant.id}>
            <TableCell className="font-medium">{restaurant.name}</TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1">
                {restaurant.cuisine.slice(0, 2).map((cuisine) => (
                  <Badge key={cuisine} variant="secondary" className="text-xs">
                    {cuisine}
                  </Badge>
                ))}
                {restaurant.cuisine.length > 2 && (
                  <Badge variant="outline" className="text-xs">
                    +{restaurant.cuisine.length - 2}
                  </Badge>
                )}
              </div>
            </TableCell>
            <TableCell>{getPriceRangeDisplay(restaurant.priceRange)}</TableCell>
            <TableCell className="max-w-[150px] truncate">{restaurant.city}</TableCell>
            <TableCell>
              <Badge className={getStatusColor(restaurant.status)}>
                {restaurant.status}
              </Badge>
            </TableCell>
            <TableCell>
              {restaurant.rating > 0 ? `${restaurant.rating.toFixed(1)} ⭐` : 'N/A'}
            </TableCell>
            <TableCell>{restaurant.reservationCount}</TableCell>
            <TableCell className="text-sm text-gray-600">
              {formatDate(restaurant.createdAt)}
            </TableCell>
            <TableCell>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewRestaurant(restaurant.id)}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
