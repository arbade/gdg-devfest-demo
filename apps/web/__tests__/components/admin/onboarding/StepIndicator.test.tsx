import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StepIndicator, ONBOARDING_STEPS } from '@/components/admin/onboarding/StepIndicator';

describe('StepIndicator', () => {
  const mockOnStepClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders all steps', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={1}
        />
      );

      expect(screen.getByText('Basic Info')).toBeInTheDocument();
      expect(screen.getByText('Hours')).toBeInTheDocument();
      expect(screen.getByText('Tables')).toBeInTheDocument();
      expect(screen.getByText('Rules')).toBeInTheDocument();
      expect(screen.getByText('Review')).toBeInTheDocument();
    });

    it('highlights current step', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={2}
        />
      );

      // Step 2 (Hours) should be highlighted as current
      const stepButtons = screen.getAllByRole('button');
      expect(stepButtons[1]).toHaveClass('bg-blue-600');
    });

    it('shows checkmarks on completed steps', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={3}
        />
      );

      // Steps 1 and 2 should be completed (showing checkmarks)
      // The aria-hidden check icons should be present
      const stepButtons = screen.getAllByRole('button');
      expect(stepButtons[0]).toHaveClass('bg-emerald-600');
      expect(stepButtons[1]).toHaveClass('bg-emerald-600');
    });

    it('shows step numbers for incomplete steps', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={1}
        />
      );

      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  describe('Navigation', () => {
    it('does not allow navigation when allowNavigation is false', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={3}
          onStepClick={mockOnStepClick}
          allowNavigation={false}
        />
      );

      const stepButtons = screen.getAllByRole('button');
      fireEvent.click(stepButtons[0]); // Click step 1

      expect(mockOnStepClick).not.toHaveBeenCalled();
    });

    it('allows navigation to previous steps when allowNavigation is true', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={3}
          onStepClick={mockOnStepClick}
          allowNavigation={true}
        />
      );

      const stepButtons = screen.getAllByRole('button');
      fireEvent.click(stepButtons[0]); // Click step 1

      expect(mockOnStepClick).toHaveBeenCalledWith(1);
    });

    it('does not allow navigation to future steps', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={2}
          onStepClick={mockOnStepClick}
          allowNavigation={true}
        />
      );

      const stepButtons = screen.getAllByRole('button');
      fireEvent.click(stepButtons[3]); // Click step 4 (future)

      expect(mockOnStepClick).not.toHaveBeenCalled();
    });

    it('does not allow clicking current step', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={2}
          onStepClick={mockOnStepClick}
          allowNavigation={true}
        />
      );

      const stepButtons = screen.getAllByRole('button');
      fireEvent.click(stepButtons[1]); // Click current step (2)

      expect(mockOnStepClick).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('marks current step with aria-current', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={2}
        />
      );

      const stepButtons = screen.getAllByRole('button');
      expect(stepButtons[1]).toHaveAttribute('aria-current', 'step');
    });

    it('has accessible navigation landmark', () => {
      render(
        <StepIndicator
          steps={ONBOARDING_STEPS}
          currentStep={1}
        />
      );

      expect(screen.getByRole('navigation')).toHaveAttribute('aria-label', 'Progress');
    });
  });

  describe('ONBOARDING_STEPS constant', () => {
    it('has 5 steps', () => {
      expect(ONBOARDING_STEPS).toHaveLength(5);
    });

    it('has correct step names', () => {
      expect(ONBOARDING_STEPS.map(s => s.name)).toEqual([
        'Basic Info',
        'Hours',
        'Tables',
        'Rules',
        'Review',
      ]);
    });

    it('has sequential IDs 1-5', () => {
      expect(ONBOARDING_STEPS.map(s => s.id)).toEqual([1, 2, 3, 4, 5]);
    });
  });
});

