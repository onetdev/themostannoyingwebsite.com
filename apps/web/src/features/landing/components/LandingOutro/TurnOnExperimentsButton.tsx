'use client';

import { Button, toast } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useExperimentPreferencesStore } from '@/stores';

/**
 * Closing call to action that enables every public experiment and reports the
 * change through the shared toaster.
 */
export function TurnOnExperimentsButton() {
  const t = useTranslations('landing.outro');
  const publicLevel = useExperimentPreferencesStore(
    (state) => state.publicLevel,
  );
  const allEnable = useExperimentPreferencesStore((state) => state.allEnable);

  const handleClick = () => {
    const alreadyOn = publicLevel.current >= publicLevel.max;
    allEnable();

    toast(
      alreadyOn
        ? t('toast.alreadyOn')
        : t('toast.turnedOn', { count: publicLevel.max }),
      { icon: alreadyOn ? '😈' : '🔥' },
    );
  };

  return (
    <Button
      size="lg"
      onClick={handleClick}
      data-track="content:home:outro:turn-on"
    >
      {t('turnOnCta')}
    </Button>
  );
}
