'use client';

import { Button, toast } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { usePainPreferencesStore } from '@/stores';

/**
 * Hero action that genuinely disables every public experiment and reports
 * what happened through the shared toaster.
 */
export function TurnOffExperimentsButton() {
  const t = useTranslations('landing.hero');
  const publicLevel = usePainPreferencesStore((state) => state.publicLevel);
  const allDisable = usePainPreferencesStore((state) => state.allDisable);

  const handleClick = () => {
    const count = publicLevel.current;
    allDisable();

    toast(
      count === 0 ? t('toast.alreadyOff') : t('toast.turnedOff', { count }),
      { icon: count === 0 ? '😴' : '🔇' },
    );
  };

  return (
    <Button
      variant="outline"
      size="lg"
      onClick={handleClick}
      data-track="content:home:hero:virgin"
    >
      {t('secondaryCta')}
    </Button>
  );
}
