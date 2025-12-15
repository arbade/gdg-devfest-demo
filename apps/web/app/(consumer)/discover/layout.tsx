import type { Metadata } from 'next';

/**
 * Metadata for the Discovery page
 *
 * Story 3.10: Discovery Page Layout - Task 1.3
 */
export const metadata: Metadata = {
  title: 'Discover Restaurants | Restaurant Reservation',
  description:
    'Find and discover the best restaurants near you. Search by cuisine, price range, rating, and location. Book your table today.',
  keywords: [
    'restaurants',
    'discover',
    'find restaurants',
    'restaurant search',
    'dining',
    'reservations',
    'food',
    'cuisine',
  ],
  openGraph: {
    title: 'Discover Restaurants',
    description:
      'Find and discover the best restaurants near you. Search by cuisine, price range, rating, and location.',
    type: 'website',
  },
};

export default function DiscoverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
