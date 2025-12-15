'use client';

import Link from 'next/link';
import { useState, useCallback } from 'react';

import { RegistrationModal, LoginModal } from '@/components/auth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/lib/auth/auth-context';

export default function Home() {
  const [showRegistration, setShowRegistration] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const { isAuthenticated, user, login, logout } = useAuth();

  // Handle successful login (AC4)
  const handleLoginSuccess = useCallback((accessToken: string) => {
    login(accessToken);
    setShowLogin(false);
  }, [login]);

  // Handle modal switching (AC7)
  const handleSwitchToLogin = useCallback(() => {
    setShowRegistration(false);
    setShowLogin(true);
  }, []);

  const handleSwitchToRegister = useCallback(() => {
    setShowLogin(false);
    setShowRegistration(true);
  }, []);

  // Handle logout
  const handleLogout = useCallback(() => {
    logout();
  }, [logout]);

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Header with Auth Buttons (AC1, AC4) */}
        <div className="flex justify-between items-center">
          <div />
          <div className="flex gap-2 items-center">
            {isAuthenticated ? (
              <>
                <Link href="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={undefined} alt={user?.name || 'User'} />
                    <AvatarFallback className="text-xs">
                      {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-muted-foreground">
                    {user?.name || 'User'}
                  </span>
                </Link>
                <Button variant="ghost" onClick={handleLogout}>
                  Log Out
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setShowLogin(true)}>
                  Log In
                </Button>
                <Button onClick={() => setShowRegistration(true)}>Sign Up</Button>
              </>
            )}
          </div>
        </div>

        {/* Hero Section */}
        <div className="text-center space-y-4">
          <h1 className="font-display text-4xl font-bold text-brand-primary">
            Restaurant Reservation
          </h1>
          <p className="text-muted-foreground text-lg">Book your perfect dining experience</p>
          <div className="flex justify-center gap-4 pt-4">
            <Button size="lg">Find a Table</Button>
            <Button variant="outline" size="lg" onClick={() => setShowRegistration(true)}>
              Create Account
            </Button>
          </div>
        </div>

        {/* Auth Modals (AC1, AC7) */}
        <RegistrationModal
          open={showRegistration}
          onOpenChange={setShowRegistration}
          onLoginClick={handleSwitchToLogin}
        />
        <LoginModal
          open={showLogin}
          onOpenChange={setShowLogin}
          onSuccess={handleLoginSuccess}
          onSwitchToRegister={handleSwitchToRegister}
        />

        {/* Theme Showcase */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* Consumer Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-brand-primary">Consumer</CardTitle>
              <CardDescription>For diners booking tables</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Warm, inviting theme for the booking experience.
              </p>
              <Button>Book a Table</Button>
            </CardContent>
          </Card>

          {/* Dashboard Card */}
          <Card className="theme-dashboard">
            <CardHeader>
              <CardTitle className="text-primary">Dashboard</CardTitle>
              <CardDescription>For restaurant hosts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Professional theme for managing reservations.
              </p>
              <Button>View Dashboard</Button>
            </CardContent>
          </Card>

          {/* Admin Card */}
          <Card className="theme-admin">
            <CardHeader>
              <CardTitle className="text-primary">Admin</CardTitle>
              <CardDescription>For system administrators</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Systematic theme for operations.</p>
              <Button>Admin Portal</Button>
            </CardContent>
          </Card>
        </div>

        {/* Status Colors */}
        <Card>
          <CardHeader>
            <CardTitle>Status Colors</CardTitle>
            <CardDescription>Semantic color system from UX spec</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <span className="inline-flex items-center rounded-full bg-success/10 px-3 py-1 text-sm font-medium text-success">
                Confirmed
              </span>
              <span className="inline-flex items-center rounded-full bg-warning/10 px-3 py-1 text-sm font-medium text-warning">
                Pending
              </span>
              <span className="inline-flex items-center rounded-full bg-error/10 px-3 py-1 text-sm font-medium text-error">
                Cancelled
              </span>
              <span className="inline-flex items-center rounded-full bg-info/10 px-3 py-1 text-sm font-medium text-info">
                Info
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
