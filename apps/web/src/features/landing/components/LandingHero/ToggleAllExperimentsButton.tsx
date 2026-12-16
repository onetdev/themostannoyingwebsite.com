'use client';

import { Button, toast } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useExperimentPreferencesStore } from '@/stores';

/**
 * Hero action that flips every public experiment between all-off and all-on.
 *
 * The label follows the store so the button never offers a state that already
 * holds: it invites visitors to "turn it all on" only while nothing is running,
 * and switches to "turn it all off" once anything is.
 */
export function ToggleAllExperimentsButton() {
  const t = useTranslations('landing.hero');
  const publicLevel = useExperimentPreferencesStore(
    (state) => state.publicLevel,
  );
  const allDisable = useExperimentPreferencesStore((state) => state.allDisable);
  const allEnable = useExperimentPreferencesStore((state) => state.allEnable);

  const isAllOff = publicLevel.current === 0;

  const handleClick = () => {
    if (isAllOff) {
      allEnable();
      toast(t('toast.turnedOn', { count: publicLevel.max }), { icon: '🔥' });
      return;
    }

    allDisable();
    toast(t('toast.turnedOff', { count: publicLevel.current }), {
      icon: '🔇',
    });
  };

  return (
    <Button
      variant="outline"
      size="lg"
      onClick={handleClick}
      data-track="content:home:hero:toggle-all"
    >
      {isAllOff ? t('turnOnCta') : t('turnOffCta')}
    </Button>
  );
}
