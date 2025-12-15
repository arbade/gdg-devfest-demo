'use client';

import { useRouter } from 'next/navigation';
import { Suspense } from 'react';

import { AdminLoginForm } from '@/components/admin/admin-login-form';

/**
 * Admin Portal Home Page
 *
 * Shows admin login form if not authenticated,
 * redirects to dashboard if already logged in
 */
export default function AdminPage() {
  const router = useRouter();

  const handleLoginSuccess = () => {
    // Redirect to admin dashboard after successful login
    router.push('/admin/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-display font-bold text-primary mb-2">
            Admin Portal
          </h1>
          <p className="text-muted-foreground">
            Sign in to manage restaurants, staff, and platform settings
          </p>
        </div>

        <Suspense fallback={<div className="text-center">Loading...</div>}>
          <AdminLoginForm onSuccess={handleLoginSuccess} />
        </Suspense>
      </div>
    </div>
  );
}
