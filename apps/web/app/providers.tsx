'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';

import { AuthProvider } from '@/lib/auth/auth-context';

interface ProvidersProps {
  children: ReactNode;
}

/**
 * Create QueryClient with default options
 */
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000, // 1 minute
        gcTime: 5 * 60 * 1000, // 5 minutes
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

// Browser-side QueryClient singleton
let browserQueryClient: QueryClient | undefined = undefined;

function getQueryClient() {
  if (typeof window === 'undefined') {
    // Server: always make a new query client
    return makeQueryClient();
  } else {
    // Browser: make a new query client if we don't already have one
    if (!browserQueryClient) browserQueryClient = makeQueryClient();
    return browserQueryClient;
  }
}

/**
 * Client-side providers wrapper
 *
 * Wraps the app with all client-side context providers.
 * This pattern keeps the root layout as a Server Component
 * while allowing client-side providers like AuthProvider.
 */
export function Providers({ children }: ProvidersProps) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <Toaster
          position="bottom-center"
          duration={5000}
          visibleToasts={3}
          closeButton
          richColors
          // Accessibility: Sonner uses role="status" and aria-live="polite" by default
          // Escape key dismissal is handled by Sonner automatically
          toastOptions={{
            classNames: {
              toast: 'bg-background border-border min-h-[56px]',
              title: 'text-foreground font-semibold',
              description: 'text-muted-foreground',
              success: 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800',
              error: 'bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800',
              warning: 'bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-800',
              // Ensure action buttons are accessible with minimum touch target
              actionButton: 'bg-primary text-primary-foreground hover:bg-primary/90 min-h-[44px] min-w-[44px] px-4',
              closeButton: 'bg-background border-border hover:bg-muted min-h-[44px] min-w-[44px]',
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}
