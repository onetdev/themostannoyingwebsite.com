'use client';

import {
  useAppHotkeyList,
  useFormatForDisplay,
  useHotkeyScopesState,
} from '@tanstack/react-hotkeys';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useUserPreferencesStore } from '@/stores';
import {
  buildHotkeyRows,
  groupHotkeyRows,
  type PlatformFilter,
} from '../utils/hotkey-rows';

export function useHotkeyRows() {
  const t = useTranslations('hotkeys');
  const hotkeyList = useAppHotkeyList();
  const formatForDisplay = useFormatForDisplay();
  const { exclusive } = useHotkeyScopesState();
  const hideUnavailableHotkeys = useUserPreferencesStore(
    (state) => state.hideUnavailableHotkeys,
  );
  const hotkeysEnabled = useUserPreferencesStore(
    (state) => state.hotkeysEnabled,
  );
  const [platform, setPlatform] = useState<PlatformFilter>('auto');

  const rows = useMemo(
    () =>
      buildHotkeyRows({
        exclusiveScope: exclusive,
        format: (hotkey, options) => formatForDisplay(hotkey, options),
        hideUnavailable: hideUnavailableHotkeys,
        hotkeysEnabled,
        items: hotkeyList,
        platform,
        sequenceSeparator: t('keys.thenSeparator'),
      }),
    [
      exclusive,
      formatForDisplay,
      hideUnavailableHotkeys,
      hotkeyList,
      hotkeysEnabled,
      platform,
      t,
    ],
  );

  const groups = useMemo(() => groupHotkeyRows(rows), [rows]);

  return { groups, platform, setPlatform };
}
