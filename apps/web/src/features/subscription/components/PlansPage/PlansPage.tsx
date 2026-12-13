'use client';

import { PageHeadline } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { emit } from '@/platform/events/event-bus';
import { Link } from '@/platform/react';
import { ShareButton } from '@/platform/share/components';
import type {
  BillingCycle,
  SubscriptionFeature,
  SubscriptionPackage,
} from '../../schemas';
import { BillingCycleSelector } from './BillingCycleSelector';
import { Disclaimer } from './Disclaimer';
import { PlanCard } from './PlanCard';
import { PlanComparison } from './PlanComparison';
import {
  PurchaseProofToast,
  type PurchaseProofToastProps,
} from './PurchaseProofToast';
import {
  UrgencyCountdown,
  type UrgencyCountdownProps,
} from './UrgencyCountdown';

interface PlansPageProps {
  plans: SubscriptionPackage[];
  features: SubscriptionFeature[];
  socialProofConfig: Pick<PurchaseProofToastProps, 'minDelayMs' | 'maxDelayMs'>;
  urgencyConfig?: Pick<
    UrgencyCountdownProps,
    'discountPercentage' | 'timeoutSeconds'
  >;
}

export function PlansPage({
  plans,
  features,
  urgencyConfig,
  socialProofConfig,
}: PlansPageProps) {
  const t = useTranslations();
  const [isDiscountActive, setIsDiscountActive] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>(
    plans.find((plan) => plan.isPopular)?.key ?? '',
  );

  const onUrgencyTick = useCallback(
    (timeLeft: number) => setIsDiscountActive(timeLeft > 0),
    [],
  );

  const handleSelectPlan = useCallback((key: string) => {
    setSelectedPlanKey(key);
    emit('subscription:package-selected', {
      packageId: key,
    });
  }, []);

  return (
    <>
      <PurchaseProofToast plans={plans} {...socialProofConfig} />
      <PageHeadline
        className="mb-6"
        actions={<ShareButton section="subscription:plans" />}
      >
        {t('subscription.landing.headline')}
      </PageHeadline>

      <div className="mb-8 flex flex-col items-center gap-5 md:flex-row md:items-baseline md:justify-between">
        <div>
          {urgencyConfig && (
            <UrgencyCountdown onTick={onUrgencyTick} {...urgencyConfig} />
          )}
        </div>
        <BillingCycleSelector
          billingCycle={billingCycle}
          setBillingCycle={setBillingCycle}
        />
      </div>

      <div
        className="mb-12 flex flex-wrap justify-center gap-6 pb-6"
        data-track-section="subscription:plans"
      >
        {plans.map((plan) => {
          return (
            <PlanCard
              key={plan.key}
              plan={plan}
              billingCycle={billingCycle}
              extraDiscountPercentage={
                isDiscountActive
                  ? (urgencyConfig?.discountPercentage ?? 0)
                  : undefined
              }
              isSelected={selectedPlanKey === plan.key}
              onSelect={() => handleSelectPlan(plan.key)}
            />
          );
        })}
      </div>

      <div className="mb-20 overflow-x-auto">
        <PlanComparison features={features} plans={plans} />
      </div>

      <Disclaimer />

      <div
        className="mt-12 flex justify-center pb-10"
        data-track-section="subscription:plans"
      >
        <Link
          hrefFor={'plans.cancellation'}
          className="text-muted-foreground hover:text-foreground text-xs transition-colors underline decoration-dotted underline-offset-4"
          data-track="subscription:cancellation-link"
        >
          {t('subscription.landing.cancellation.link')}
        </Link>
      </div>
    </>
  );
}
