'use client';

import { Button } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/platform/i18n/navigation';

const LUCKY_ROUTES = [
  '/articles',
  '/shorts',
  '/dilf',
  '/only-spams',
  '/hot-things',
  '/flaim-a-phone',
  '/games/egg-tower',
  '/plans',
  '/achievements',
  '/about',
  '/donate',
  '/search',
  '/settings',
  '/virgin',
] as const;

/**
 * Picks a destination only when clicked, so each press can lead somewhere
 * different without any server round-trip.
 */
export function FeelingLuckyButton() {
  const t = useTranslations('landing.outro');
  const router = useRouter();

  const handleClick = () => {
    const index = Math.floor(Math.random() * LUCKY_ROUTES.length);
    router.push(LUCKY_ROUTES[index]);
  };

  return (
    <Button
      variant="outline"
      size="lg"
      onClick={handleClick}
      data-track="content:home:outro:lucky"
    >
      {t('luckyCta')}
    </Button>
  );
}
