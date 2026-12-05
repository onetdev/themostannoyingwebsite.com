'use client';

import { useAppHotkeyList, useFormatForDisplay } from '@tanstack/react-hotkeys';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import {
  buildHotkeyRows,
  groupHotkeyRows,
  type PlatformFilter,
} from '../utils/hotkey-rows';

export function useHotkeyRows() {
  const t = useTranslations('hotkeys');
  const hotkeyList = useAppHotkeyList();
  const formatForDisplay = useFormatForDisplay();
  const [platform, setPlatform] = useState<PlatformFilter>('auto');

  const rows = useMemo(
    () =>
      buildHotkeyRows({
        format: (hotkey, options) => formatForDisplay(hotkey, options),
        items: hotkeyList,
        platform,
        sequenceSeparator: t('keys.thenSeparator'),
      }),
    [formatForDisplay, hotkeyList, platform, t],
  );

  const groups = useMemo(() => groupHotkeyRows(rows), [rows]);

  return { groups, platform, setPlatform };
}
