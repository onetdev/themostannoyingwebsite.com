'use client';

import { Card } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { PageHeader } from '@/components/PageHeader';
import { useNavigationProvider } from '@/platform/react';
import { useCancellationForm } from '../../hooks';
import {
  CANCELLATION_STEP_ORDER,
  type CancellationStep,
  transitionCancellationStep,
} from '../../state-machine/cancellation-step';
import { ConfirmationStep } from './steps/ConfirmationStep';
import { EmailStep } from './steps/EmailStep';
import { EssayStep } from './steps/EssayStep';
import { ReasonsStep } from './steps/ReasonsStep';
import { UpsellStep } from './steps/UpsellStep';
import { ValdoStep } from './steps/ValdoStep';

export function CancellationPage() {
  const t = useTranslations('subscription.cancellation.page');
  const { push } = useNavigationProvider();
  const [step, setStep] = useState<CancellationStep>(
    CANCELLATION_STEP_ORDER[0],
  );
  const methods = useCancellationForm({
    onSuccess: () => {
      setStep((current) =>
        transitionCancellationStep(current, {
          type: 'GO_TO',
          step: 'confirmation',
        }),
      );
    },
  });

  const nextStep = useCallback(() => {
    setStep((current) => transitionCancellationStep(current, { type: 'NEXT' }));
  }, []);

  const handleAbort = () => {
    methods.reset();
    push('home');
  };

  const handleSpecialDeal = () => {
    push('plans.special-deal');
  };

  const handleUpgrade = () => {
    push('plans');
  };

  const renderStep = () => {
    switch (step) {
      case 'reasons':
        return <ReasonsStep onNext={nextStep} />;
      case 'feedback':
        return <EssayStep onNext={nextStep} onAbort={handleAbort} />;
      case 'valdo':
        return <ValdoStep onNext={nextStep} />;
      case 'upsell':
        return (
          <UpsellStep onNext={nextStep} onSpecialDeal={handleSpecialDeal} />
        );
      case 'email':
        return (
          <EmailStep onNext={nextStep} onSpecialDeal={handleSpecialDeal} />
        );
      case 'confirmation':
        return (
          <ConfirmationStep
            onAbort={handleAbort}
            onUpgrade={handleUpgrade}
            onSpecialDeal={handleSpecialDeal}
          />
        );
      default:
        return null;
    }
  };

  return (
    <FormProvider {...methods}>
      <div
        className="w-full print:m-0 print:max-w-full"
        data-track-section="subscription:cancellation"
      >
        <PageHeader
          title={t('title')}
          className="print:hidden"
          share="subscription:cancellation"
        />
        <Card className="p-6 print:border-0 print:bg-transparent print:p-0 print:shadow-none">
          {renderStep()}
        </Card>
      </div>
    </FormProvider>
  );
}
