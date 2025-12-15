'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Step {
  id: number;
  name: string;
  description?: string;
}

interface StepIndicatorProps {
  steps: Step[];
  currentStep: number;
  onStepClick?: (step: number) => void;
  allowNavigation?: boolean;
}

/**
 * Step indicator component for multi-step wizard
 * Shows progress through onboarding steps with visual indicators
 */
export function StepIndicator({
  steps,
  currentStep,
  onStepClick,
  allowNavigation = false,
}: StepIndicatorProps) {
  const handleStepClick = (stepId: number) => {
    if (allowNavigation && onStepClick && stepId < currentStep) {
      onStepClick(stepId);
    }
  };

  return (
    <nav aria-label="Progress" className="w-full">
      <ol className="flex items-center justify-between">
        {steps.map((step, index) => {
          const isCompleted = step.id < currentStep;
          const isCurrent = step.id === currentStep;
          const isClickable = allowNavigation && step.id < currentStep;

          return (
            <li
              key={step.id}
              className={cn(
                'flex items-center',
                index !== steps.length - 1 && 'flex-1'
              )}
            >
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleStepClick(step.id)}
                  disabled={!isClickable}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-200',
                    isCompleted && 'border-emerald-600 bg-emerald-600 text-white',
                    isCurrent && 'border-blue-600 bg-blue-600 text-white',
                    !isCompleted && !isCurrent && 'border-gray-300 bg-white text-gray-500',
                    isClickable && 'cursor-pointer hover:bg-emerald-700',
                    !isClickable && 'cursor-default'
                  )}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {isCompleted ? (
                    <Check className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <span className="text-sm font-medium">{step.id}</span>
                  )}
                </button>
                <span
                  className={cn(
                    'mt-2 text-xs font-medium text-center max-w-[80px]',
                    (isCompleted || isCurrent) && 'text-gray-900',
                    !isCompleted && !isCurrent && 'text-gray-500'
                  )}
                >
                  {step.name}
                </span>
              </div>

              {/* Connector line */}
              {index !== steps.length - 1 && (
                <div
                  className={cn(
                    'mx-2 h-0.5 flex-1 transition-colors duration-200',
                    step.id < currentStep ? 'bg-emerald-600' : 'bg-gray-200'
                  )}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Default onboarding steps for restaurant wizard
 */
export const ONBOARDING_STEPS: Step[] = [
  { id: 1, name: 'Basic Info', description: 'Name, description, cuisine' },
  { id: 2, name: 'Hours', description: 'Operating hours' },
  { id: 3, name: 'Tables', description: 'Table setup' },
  { id: 4, name: 'Rules', description: 'Availability rules' },
  { id: 5, name: 'Review', description: 'Final review' },
];

