import {
  Badge,
  Button,
  type ButtonProps,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Separator,
} from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';

import {
  BILLING_CYCLE_MONTH_MAP,
  type BillingCycle,
  type SubscriptionPackage,
} from '../../schemas';
import { RollingNumber } from './RollingNumber';

export interface PlanCardProps {
  plan: SubscriptionPackage;
  billingCycle: BillingCycle;
  extraDiscountPercentage?: number;
  isSelected?: boolean;
  isOutOfStock?: boolean;
  onSelect?: () => void;
}

export function PlanCard({
  plan,
  billingCycle,
  extraDiscountPercentage: extraDiscount,
  isSelected,
  isOutOfStock,
  onSelect,
}: PlanCardProps) {
  const t = useTranslations();

  const priceBase = plan.monthlyPriceByCycle[billingCycle];
  const priceDiscountCorrected = extraDiscount
    ? priceBase * (1 - extraDiscount)
    : priceBase;
  const cumulativeDiscountPercentage =
    1 - priceDiscountCorrected / plan.monthlyPriceByCycle.monthly;

  const totalCharge =
    priceDiscountCorrected * BILLING_CYCLE_MONTH_MAP[billingCycle];

  let label = t('common.action.select');
  if (isSelected) {
    label = t('common.action.done');
  }
  if (isOutOfStock) {
    label = t('subscription.landing.status.outOfStock');
  }

  let variant: ButtonProps['variant'] = 'outline';
  if (isSelected) {
    variant = 'default';
  }
  if (isOutOfStock) {
    variant = 'outline';
  }

  return (
    <Card
      data-testid={`plan-card-${plan.key}`}
      className={cn(
        'hover:border-primary relative mx-auto flex h-full w-full max-w-sm flex-col overflow-hidden border-2 transition-colors lg:max-w-none',
        isSelected ? 'border-primary' : 'border-border',
      )}
    >
      <div
        aria-hidden={!plan.isPopular || undefined}
        className={cn(
          'flex h-8 shrink-0 -mt-6 -mb-6 items-center justify-center px-3 text-center text-xs font-bold tracking-wider uppercase',
          plan.isPopular
            ? isSelected
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-muted text-muted-foreground'
            : 'invisible',
        )}
      >
        {plan.isPopular ? t('subscription.landing.mostPopular') : null}
      </div>
      <CardHeader>
        <div className="mb-2 text-4xl">{plan.icon}</div>
        <CardTitle>{t(plan.titleKey)}</CardTitle>
      </CardHeader>
      <CardContent className="grow">
        <div className="mb-5 flex flex-col">
          {cumulativeDiscountPercentage ? (
            <>
              <div
                className="text-muted-foreground text-sm line-through"
                data-testid="original-price"
              >
                <RollingNumber
                  value={t('subscription.landing.pricePerMonth', {
                    price: formatCurrency(priceBase),
                  })}
                />
              </div>
              <div
                className="text-primary flex items-center text-2xl font-bold"
                data-testid="discounted-price"
              >
                <RollingNumber
                  value={t('subscription.landing.pricePerMonth', {
                    price: formatCurrency(priceDiscountCorrected),
                  })}
                />
                <Badge className="ml-2">
                  {t('subscription.landing.discount', {
                    amount: Math.round(cumulativeDiscountPercentage * 100),
                  })}
                </Badge>
              </div>
            </>
          ) : (
            <div
              className="text-primary text-2xl font-bold"
              data-testid="original-price"
            >
              <RollingNumber
                value={t('subscription.landing.pricePerMonth', {
                  price: formatCurrency(priceBase),
                })}
              />
            </div>
          )}
        </div>
        <p className="mb-4">{t(plan.descriptionKey)}</p>
        <Separator />
        <div
          className="text-muted-foreground mt-2 text-xs leading-tight italic"
          data-testid="charge-disclaimer"
        >
          {t('subscription.landing.billing.chargeDisclaimer', {
            amount: formatCurrency(totalCharge),
          })}{' '}
          &mdash; {t(`subscription.landing.billing.cycle.${billingCycle}`)}*
        </div>
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          variant={variant}
          disabled={isOutOfStock}
          data-track="subscription:select-plan"
          data-track-key={plan.key}
          onClick={onSelect}
        >
          {label}
        </Button>
      </CardFooter>
    </Card>
  );
}
