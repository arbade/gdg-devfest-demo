'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import type { UserPreferences, PriceRange } from '@/lib/types/user';
import { PRICE_RANGE_LABELS } from '@/lib/types/user';

/**
 * Props for PreferencesView component
 */
interface PreferencesViewProps {
  /** User preferences data to display */
  preferences: UserPreferences;
  /** Callback when edit button is clicked */
  onEdit: () => void;
}

/**
 * PreferencesView Component (AC1)
 *
 * Displays user preferences in a card layout.
 *
 * Features:
 * - Cuisine preferences as tags/chips
 * - Price range with $ symbols
 * - Notification preferences with status indicators
 * - Edit Preferences button
 */
export function PreferencesView({ preferences, onEdit }: PreferencesViewProps) {
  // Safely get price range info with fallback to default (Moderate)
  const priceRangeInfo =
    PRICE_RANGE_LABELS[preferences.priceRange as PriceRange] || PRICE_RANGE_LABELS[2];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dining Preferences</CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Favorite Cuisines */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Favorite Cuisines</h3>
          <div className="flex flex-wrap gap-2" role="list" aria-label="Selected cuisines">
            {preferences.cuisine.length > 0 ? (
              preferences.cuisine.map((cuisine) => (
                <Badge key={cuisine} variant="secondary" role="listitem">
                  {cuisine}
                </Badge>
              ))
            ) : (
              <span className="text-muted-foreground text-sm">No cuisines selected</span>
            )}
          </div>
        </div>

        {/* Price Range */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Price Range</h3>
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{priceRangeInfo.symbol}</span>
            <span className="text-muted-foreground">({priceRangeInfo.label})</span>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Notification Preferences</h3>
          <div className="space-y-1">
            <div className="flex justify-between items-center py-1">
              <span>Email notifications</span>
              <span
                className={
                  preferences.notifications.email
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-muted-foreground'
                }
              >
                {preferences.notifications.email ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span>SMS notifications</span>
              <span
                className={
                  preferences.notifications.sms
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-muted-foreground'
                }
              >
                {preferences.notifications.sms ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span>Push notifications</span>
              <span
                className={
                  preferences.notifications.push
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-muted-foreground'
                }
              >
                {preferences.notifications.push ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </div>
        </div>
      </CardContent>

      <CardFooter>
        <Button onClick={onEdit}>Edit Preferences</Button>
      </CardFooter>
    </Card>
  );
}
