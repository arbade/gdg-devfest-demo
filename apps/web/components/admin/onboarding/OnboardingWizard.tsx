'use client';

import { useState, useEffect, useCallback, Component, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

// Error boundary for wizard steps
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class WizardErrorBoundary extends Component<
  { children: ReactNode; onReset: () => void },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode; onReset: () => void }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Wizard error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-500" />
            <h3 className="text-lg font-semibold mb-2">Something went wrong</h3>
            <p className="text-gray-500 mb-4">
              {this.state.error?.message || 'An unexpected error occurred'}
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                this.props.onReset();
              }}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { StepIndicator, ONBOARDING_STEPS } from './StepIndicator';
import { BasicInfoStep, BasicInfoFormData } from './BasicInfoStep';
import {
  createDraftRestaurant,
  updateDraftRestaurant,
  getDraftRestaurantById,
  DraftRestaurant,
} from '@/lib/api/admin-restaurants';

interface OnboardingWizardProps {
  draftId?: string; // For resuming existing drafts
}

// Local storage key for unsaved changes
const UNSAVED_CHANGES_KEY = 'restaurant-onboarding-unsaved';

/**
 * Main onboarding wizard container component
 * Manages step state, form data, and navigation
 */
export function OnboardingWizard({ draftId }: OnboardingWizardProps) {
  const router = useRouter();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [draftRestaurant, setDraftRestaurant] = useState<DraftRestaurant | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Load existing draft if editing
  useEffect(() => {
    if (draftId) {
      loadDraft(draftId);
    } else if (typeof window !== 'undefined') {
      // Check for unsaved changes in localStorage (client-side only)
      try {
        const unsaved = localStorage.getItem(UNSAVED_CHANGES_KEY);
        if (unsaved) {
          const data = JSON.parse(unsaved);
          if (data.step && data.formData) {
            setCurrentStep(data.step);
            // Note: Form data will be passed to BasicInfoStep as initialData
          }
        }
      } catch (e) {
        localStorage.removeItem(UNSAVED_CHANGES_KEY);
      }
    }
  }, [draftId]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const loadDraft = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const draft = await getDraftRestaurantById(id);
      setDraftRestaurant(draft);
      setCurrentStep(draft.onboardingStep || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load draft');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBasicInfoSubmit = async (data: BasicInfoFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      if (draftRestaurant) {
        // Update existing draft
        const updated = await updateDraftRestaurant(draftRestaurant.id, {
          ...data,
          onboardingStep: 2,
        });
        setDraftRestaurant(updated);
      } else {
        // Create new draft
        const created = await createDraftRestaurant(data);
        setDraftRestaurant(created);
        
        // Update URL to include draft ID for refresh safety
        router.replace(`/admin/restaurants/onboarding/${created.id}`);
      }

      // Clear unsaved changes
      if (typeof window !== 'undefined') {
        localStorage.removeItem(UNSAVED_CHANGES_KEY);
      }
      setHasUnsavedChanges(false);

      // Move to next step
      setCurrentStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save restaurant');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = useCallback(() => {
    if (hasUnsavedChanges) {
      setShowCancelDialog(true);
    } else {
      router.push('/admin/restaurants');
    }
  }, [hasUnsavedChanges, router]);

  const confirmCancel = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(UNSAVED_CHANGES_KEY);
    }
    router.push('/admin/restaurants');
  };

  // Placeholder components for other steps (to be implemented in future stories)
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <BasicInfoStep
            initialData={draftRestaurant ? {
              name: draftRestaurant.name,
              description: draftRestaurant.description,
              cuisine: draftRestaurant.cuisine,
              priceRange: draftRestaurant.priceRange,
              address: draftRestaurant.address,
              location: draftRestaurant.location,
              timezone: draftRestaurant.timezone,
              phone: draftRestaurant.phone,
              email: draftRestaurant.email,
            } : undefined}
            onSubmit={handleBasicInfoSubmit}
            onCancel={handleCancel}
            isLoading={isLoading}
          />
        );
      
      case 2:
        // Placeholder for Operating Hours step (Story 8.4)
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <h3 className="text-lg font-semibold mb-2">Operating Hours</h3>
              <p className="text-gray-500 mb-4">
                This step will be implemented in Story 8.4
              </p>
              <div className="flex justify-center gap-4">
                <Button variant="outline" onClick={() => setCurrentStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setCurrentStep(3)}>
                  Skip for Now
                </Button>
              </div>
            </CardContent>
          </Card>
        );

      case 3:
        // Placeholder for Table Setup step (Story 8.5)
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <h3 className="text-lg font-semibold mb-2">Table Setup</h3>
              <p className="text-gray-500 mb-4">
                This step will be implemented in Story 8.5
              </p>
              <div className="flex justify-center gap-4">
                <Button variant="outline" onClick={() => setCurrentStep(2)}>
                  Back
                </Button>
                <Button onClick={() => setCurrentStep(4)}>
                  Skip for Now
                </Button>
              </div>
            </CardContent>
          </Card>
        );

      case 4:
        // Placeholder for Availability Rules step (Story 8.6)
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <h3 className="text-lg font-semibold mb-2">Availability Rules</h3>
              <p className="text-gray-500 mb-4">
                This step will be implemented in Story 8.6
              </p>
              <div className="flex justify-center gap-4">
                <Button variant="outline" onClick={() => setCurrentStep(3)}>
                  Back
                </Button>
                <Button onClick={() => setCurrentStep(5)}>
                  Skip for Now
                </Button>
              </div>
            </CardContent>
          </Card>
        );

      case 5:
        // Placeholder for Review step
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <h3 className="text-lg font-semibold mb-2">Review & Publish</h3>
              <p className="text-gray-500 mb-4">
                Review all information and publish your restaurant.
              </p>
              {draftRestaurant && (
                <div className="text-left max-w-md mx-auto mb-6 p-4 bg-gray-50 rounded-lg">
                  <p><strong>Name:</strong> {draftRestaurant.name}</p>
                  <p><strong>Cuisines:</strong> {draftRestaurant.cuisine.join(', ')}</p>
                  <p><strong>Price Range:</strong> {'$'.repeat(draftRestaurant.priceRange)}</p>
                  <p><strong>Address:</strong> {draftRestaurant.address.city}, {draftRestaurant.address.state}</p>
                </div>
              )}
              <div className="flex justify-center gap-4">
                <Button variant="outline" onClick={() => setCurrentStep(4)}>
                  Back
                </Button>
                <Button onClick={() => router.push('/admin/restaurants')}>
                  Finish Later
                </Button>
              </div>
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  if (isLoading && !draftRestaurant && draftId) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading draft...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-2">
          {draftRestaurant ? 'Continue Restaurant Setup' : 'Add New Restaurant'}
        </h1>
        <p className="text-gray-600">
          Complete the steps below to add a restaurant to the platform.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-8">
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={currentStep}
          allowNavigation={!!draftRestaurant}
          onStepClick={(step) => {
            if (draftRestaurant && step < currentStep) {
              setCurrentStep(step);
            }
          }}
        />
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-red-800 font-medium">Error</p>
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Step Content */}
      <WizardErrorBoundary onReset={() => setCurrentStep(1)}>
        {renderStep()}
      </WizardErrorBoundary>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard Changes?</DialogTitle>
            <DialogDescription>
              You have unsaved changes. Are you sure you want to leave? Your progress will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Continue Editing
            </Button>
            <Button variant="destructive" onClick={confirmCancel}>
              Discard Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

