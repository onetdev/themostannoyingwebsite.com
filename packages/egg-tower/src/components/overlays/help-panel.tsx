'use client';

import { useT } from '../../i18n/use-t';

export function HelpPanel() {
  const t = useT();

  return (
    <div className="flex flex-col gap-2 text-xs">
      <p className="text-muted-foreground">{t('game.controls')}</p>
      <p className="text-muted-foreground">{t('game.mapHint')}</p>
      <p className="text-muted-foreground">{t('game.dayNightHelp')}</p>
      <p className="text-muted-foreground">{t('game.cheatsHelp')}</p>
    </div>
  );
}
