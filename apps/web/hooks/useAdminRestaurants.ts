'use client';

import { useState, useEffect, useCallback } from 'react';

import { AdminRestaurantSummaryDto, AdminPaginatedRestaurantResponseDto } from '@/lib/types/restaurant';

interface AdminRestaurantFilters {
  q?: string;
  cuisine?: string[];
  status?: string;
  city?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

interface UseAdminRestaurantsReturn {
  restaurants: AdminRestaurantSummaryDto[];
  pagination: AdminPaginatedRestaurantResponseDto['pagination'] | null;
  filters: Record<string, any>;
  loading: boolean;
  error: string | null;
  updateFilters: (newFilters: Partial<AdminRestaurantFilters>) => void;
  refetch: () => void;
}

/**
 * Hook for managing admin restaurant list with filters, pagination, and sorting
 */
export function useAdminRestaurants(): UseAdminRestaurantsReturn {
  const [restaurants, setRestaurants] = useState<AdminRestaurantSummaryDto[]>([]);
  const [pagination, setPagination] = useState<AdminPaginatedRestaurantResponseDto['pagination'] | null>(null);
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRestaurants = useCallback(async (queryFilters: AdminRestaurantFilters = {}) => {
    try {
      setLoading(true);
      setError(null);

      // Build query string
      const params = new URLSearchParams();

      Object.entries(queryFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v));
          } else {
            params.append(key, String(value));
          }
        }
      });

      const response = await fetch(`/api/admin/restaurants?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch restaurants: ${response.statusText}`);
      }

      const data: AdminPaginatedRestaurantResponseDto = await response.json();

      setRestaurants(data.data);
      setPagination(data.pagination);
      setFilters(data.filters || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setRestaurants([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateFilters = useCallback((newFilters: Partial<AdminRestaurantFilters>) => {
    const currentFilters = {
      q: filters.q,
      cuisine: filters.cuisine,
      status: filters.status,
      city: filters.city,
      page: 1, // Reset to first page when filters change
      limit: filters.limit || 50,
      sortBy: filters.sortBy || 'createdAt',
      sortDir: filters.sortDir || 'desc',
      ...newFilters,
    };

    fetchRestaurants(currentFilters);
  }, [filters, fetchRestaurants]);

  const refetch = useCallback(() => {
    const currentFilters = {
      q: filters.q,
      cuisine: filters.cuisine,
      status: filters.status,
      city: filters.city,
      page: filters.page || 1,
      limit: filters.limit || 50,
      sortBy: filters.sortBy || 'createdAt',
      sortDir: filters.sortDir || 'desc',
    };

    fetchRestaurants(currentFilters);
  }, [filters, fetchRestaurants]);

  // Initial load
  useEffect(() => {
    fetchRestaurants({
      page: 1,
      limit: 50,
      sortBy: 'createdAt',
      sortDir: 'desc',
    });
  }, [fetchRestaurants]);

  return {
    restaurants,
    pagination,
    filters,
    loading,
    error,
    updateFilters,
    refetch,
  };
}
