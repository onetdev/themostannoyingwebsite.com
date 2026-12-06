'use client';

import { Switch } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useUserPreferencesStore } from '@/stores';

export function HotkeysAccessibilitySettings() {
  const t = useTranslations('hotkeys');
  const hotkeysEnabled = useUserPreferencesStore(
    (state) => state.hotkeysEnabled,
  );
  const suspendCharacterKeys = useUserPreferencesStore(
    (state) => state.suspendCharacterKeys,
  );
  const setHotkeysEnabled = useUserPreferencesStore(
    (state) => state.setHotkeysEnabled,
  );
  const setSuspendCharacterKeys = useUserPreferencesStore(
    (state) => state.setSuspendCharacterKeys,
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="hotkeys-enabled" className="font-medium text-sm">
            {t('settings.enabled')}
          </label>
          <p
            id="hotkeys-enabled-hint"
            className="text-muted-foreground text-xs"
          >
            {t('settings.enabledHint')}
          </p>
        </div>
        <Switch
          id="hotkeys-enabled"
          aria-describedby="hotkeys-enabled-hint"
          checked={hotkeysEnabled}
          onCheckedChange={setHotkeysEnabled}
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="hotkeys-suspend-character-keys"
            className="font-medium text-sm"
          >
            {t('settings.suspendCharacterKeys')}
          </label>
          <p
            id="hotkeys-suspend-character-keys-hint"
            className="text-muted-foreground text-xs"
          >
            {t('settings.suspendCharacterKeysHint')}
          </p>
        </div>
        <Switch
          id="hotkeys-suspend-character-keys"
          aria-describedby="hotkeys-suspend-character-keys-hint"
          checked={suspendCharacterKeys}
          onCheckedChange={setSuspendCharacterKeys}
        />
      </div>
    </div>
  );
}
