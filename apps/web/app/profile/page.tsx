'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PreferencesForm } from '@/components/profile/preferences-form';
import { PreferencesView } from '@/components/profile/preferences-view';
import { ProfileForm } from '@/components/profile/profile-form';
import { ProfileView } from '@/components/profile/profile-view';
import { Card, CardContent } from '@/components/ui/card';
import { logoutUser } from '@/lib/api/auth';
import { getProfile } from '@/lib/api/user';
import { useAuth } from '@/lib/auth/auth-context';
import type { UserProfile } from '@/lib/types/user';

/**
 * Profile Page (AC1)
 *
 * Protected route that displays user profile information
 * and allows editing profile details and preferences.
 *
 * Features:
 * - Redirects to home if not authenticated
 * - Shows loading state while checking auth and fetching profile
 * - Fetches full profile data from API (AC2)
 * - Switches between view and edit modes for profile
 * - Switches between view and edit modes for preferences (Story 2-11)
 * - Handles logout flow
 */
export default function ProfilePage() {
  const router = useRouter();
  const { isAuthenticated, accessToken, user, logout } = useAuth();
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingPreferences, setIsEditingPreferences] = useState(false);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Redirect to home if not authenticated (AC1)
  // Fetch full profile from API (AC2)
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/');
      return;
    }

    // Fetch full profile data from API
    const fetchProfile = async () => {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      try {
        const profile = await getProfile(accessToken);
        setProfileData(profile);
      } catch (error) {
        console.warn('Failed to fetch profile, using auth context user:', error);
        // Fall back to auth context user data if API fails
        if (user) {
          setProfileData({
            id: user.id,
            email: user.email,
            name: user.name,
            phone: null,
            avatarUrl: null,
            preferences: {
              cuisine: [],
              priceRange: 2,
              notifications: {
                email: true,
                sms: false,
                push: true,
              },
            },
            emailVerifiedAt: null,
            role: 'user',
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [isAuthenticated, accessToken, router, user]);

  // Handle logout (AC6)
  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Continue with local logout even if API call fails
      console.warn('Logout API call failed, proceeding with local logout');
    }
    logout();
    router.push('/');
  };

  // Handle profile update success
  const handleProfileUpdate = (updatedUser: UserProfile) => {
    setProfileData(updatedUser);
    setIsEditingProfile(false);
  };

  // Handle preferences update success (Story 2-11)
  const handlePreferencesUpdate = (updatedUser: UserProfile) => {
    setProfileData(updatedUser);
    setIsEditingPreferences(false);
  };

  // Show loading state while checking auth (AC1)
  if (isLoading) {
    return (
      <div className="container mx-auto max-w-2xl py-8 px-4">
        <Card>
          <CardContent className="p-8">
            <div className="flex items-center justify-center">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
              <span className="ml-3 text-muted-foreground">Loading profile...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Should not render if not authenticated (redirect should happen)
  if (!isAuthenticated || !profileData) {
    return null;
  }

  return (
    <div className="container mx-auto max-w-2xl py-8 px-4 space-y-6">
      {/* Profile Section */}
      {isEditingProfile ? (
        <ProfileForm
          user={profileData}
          onSuccess={handleProfileUpdate}
          onCancel={() => setIsEditingProfile(false)}
        />
      ) : (
        <ProfileView
          user={profileData}
          onEdit={() => setIsEditingProfile(true)}
          onLogout={handleLogout}
        />
      )}

      {/* Preferences Section (Story 2-11) */}
      {isEditingPreferences ? (
        <PreferencesForm
          preferences={profileData.preferences}
          onSuccess={handlePreferencesUpdate}
          onCancel={() => setIsEditingPreferences(false)}
        />
      ) : (
        <PreferencesView
          preferences={profileData.preferences}
          onEdit={() => setIsEditingPreferences(true)}
        />
      )}
    </div>
  );
}
