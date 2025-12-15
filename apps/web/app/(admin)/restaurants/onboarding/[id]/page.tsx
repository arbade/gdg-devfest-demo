'use client';

import { use } from 'react';
import { OnboardingWizard } from '@/components/admin/onboarding';

interface PageProps {
  params: Promise<{ id: string }>;
}

/**
 * Resume Draft Restaurant Onboarding Page
 * Continues onboarding from a saved draft
 */
export default function ResumeOnboardingPage({ params }: PageProps) {
  const { id } = use(params);
  
  return <OnboardingWizard draftId={id} />;
}

