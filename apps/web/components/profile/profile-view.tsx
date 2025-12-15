'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import type { UserProfile } from '@/lib/types/user';

/**
 * Props for ProfileView component
 */
interface ProfileViewProps {
  /** User profile data to display */
  user: UserProfile;
  /** Callback when edit button is clicked */
  onEdit: () => void;
  /** Callback when logout button is clicked */
  onLogout: () => void;
}

/**
 * ProfileView Component (AC2)
 *
 * Displays user profile information in a card layout.
 *
 * Features:
 * - Avatar with fallback to initials
 * - Name and email display
 * - Phone number (if available)
 * - Account creation date
 * - Email verification status
 * - Edit and Logout buttons
 */
export function ProfileView({ user, onEdit, onLogout }: ProfileViewProps) {
  // Format date for display
  const formatDate = (date: Date | null | undefined) => {
    if (!date) return 'Unknown';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Get initials for avatar fallback
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
            <AvatarFallback className="text-lg">{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold">{user.name}</h1>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Phone Number */}
        <div className="flex justify-between items-center py-2 border-b">
          <span className="text-muted-foreground">Phone</span>
          <span>{user.phone || 'Not provided'}</span>
        </div>

        {/* Account Created Date */}
        <div className="flex justify-between items-center py-2 border-b">
          <span className="text-muted-foreground">Member since</span>
          <span>{formatDate(user.createdAt)}</span>
        </div>

        {/* Email Verification Status */}
        <div className="flex justify-between items-center py-2 border-b">
          <span className="text-muted-foreground">Email verification</span>
          <span
            className={
              user.emailVerifiedAt
                ? 'text-green-600 dark:text-green-400'
                : 'text-yellow-600 dark:text-yellow-400'
            }
          >
            {user.emailVerifiedAt ? 'Verified' : 'Pending'}
          </span>
        </div>
      </CardContent>

      <CardFooter className="flex gap-2">
        <Button onClick={onEdit}>Edit Profile</Button>
        <Button variant="ghost" onClick={onLogout}>
          Log Out
        </Button>
      </CardFooter>
    </Card>
  );
}
