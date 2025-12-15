import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading state for the discover page
 *
 * Story 3.10: Discovery Page Layout
 *
 * Shows skeleton placeholders while the page loads.
 */
export default function DiscoverLoading() {
  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header skeleton */}
      <div className="space-y-4">
        {/* Search bar skeleton */}
        <Skeleton className="h-12 w-full rounded-lg" />

        {/* Location and filters row skeleton */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <Skeleton className="h-9 w-32 rounded-full shrink-0" />
          <Skeleton className="h-9 w-24 rounded-full shrink-0" />
          <Skeleton className="h-9 w-24 rounded-full shrink-0" />
          <Skeleton className="h-9 w-24 rounded-full shrink-0" />
          <div className="ml-auto">
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Results skeleton grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="aspect-[4/3] w-full rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
