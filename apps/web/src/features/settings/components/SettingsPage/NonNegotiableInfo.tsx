import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
} from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';

const ITEM_KEYS = [
  'unreasonableContent',
  'impossibleLogin',
  'impossibleSignup',
  'impossiblePasswordReminder',
  'flaimYourPhone',
  'fakeAiSubscription',
  'fakeUrgencyCountdowns',
  'fakePurchaseNotifications',
  'fakeComments',
  'madeUpNewsletter',
  'dilf',
  'donationBegBanner',
  'captchaChallenges',
] as const;

export async function NonNegotiableInfo() {
  const t = await getTranslations();

  return (
    <Card
      data-testid="non-negotiable-settings"
      data-track-section="settings:non-negotiable"
    >
      <CardHeader>
        <CardTitle>{t('settings.nonNegotiable.title')}</CardTitle>
        <CardDescription>
          {t('settings.nonNegotiable.description')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
          {ITEM_KEYS.map((key) => (
            <li key={key} className="flex items-center gap-2.5">
              <Icon
                icon="lock"
                aria-hidden="true"
                className="text-muted-foreground size-3 shrink-0"
              />
              <span>{t(`settings.nonNegotiable.items.${key}`)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
