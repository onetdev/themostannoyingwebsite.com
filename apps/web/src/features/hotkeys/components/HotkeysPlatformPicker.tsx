'use client';

import { ToggleGroup, ToggleGroupItem } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import type { PlatformFilter } from '../utils/hotkey-rows';

export function HotkeysPlatformPicker({
  onPlatformChange,
  platform,
}: {
  onPlatformChange: (platform: PlatformFilter) => void;
  platform: PlatformFilter;
}) {
  const t = useTranslations('hotkeys');

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
        {t('platform.label')}
      </span>
      <ToggleGroup
        value={[platform]}
        onValueChange={(values) => {
          const next = values[0];

          if (
            next === 'auto' ||
            next === 'mac' ||
            next === 'windows' ||
            next === 'linux'
          ) {
            onPlatformChange(next);
          }
        }}
        variant="outline"
        size="sm"
        aria-label={t('platform.label')}
      >
        <ToggleGroupItem value="auto">{t('platform.auto')}</ToggleGroupItem>
        <ToggleGroupItem value="mac">{t('platform.mac')}</ToggleGroupItem>
        <ToggleGroupItem value="windows">
          {t('platform.windows')}
        </ToggleGroupItem>
        <ToggleGroupItem value="linux">{t('platform.linux')}</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
