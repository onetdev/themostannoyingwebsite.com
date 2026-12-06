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
  const hideUnavailableHotkeys = useUserPreferencesStore(
    (state) => state.hideUnavailableHotkeys,
  );
  const setHotkeysEnabled = useUserPreferencesStore(
    (state) => state.setHotkeysEnabled,
  );
  const setSuspendCharacterKeys = useUserPreferencesStore(
    (state) => state.setSuspendCharacterKeys,
  );
  const setHideUnavailableHotkeys = useUserPreferencesStore(
    (state) => state.setHideUnavailableHotkeys,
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
          name="hotkeys_enabled"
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
          name="suspend_character_keys"
          aria-describedby="hotkeys-suspend-character-keys-hint"
          checked={suspendCharacterKeys}
          onCheckedChange={setSuspendCharacterKeys}
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="hotkeys-hide-unavailable"
            className="font-medium text-sm"
          >
            {t('settings.hideUnavailable')}
          </label>
          <p
            id="hotkeys-hide-unavailable-hint"
            className="text-muted-foreground text-xs"
          >
            {t('settings.hideUnavailableHint')}
          </p>
        </div>
        <Switch
          id="hotkeys-hide-unavailable"
          name="hide_unavailable_hotkeys"
          aria-describedby="hotkeys-hide-unavailable-hint"
          checked={hideUnavailableHotkeys}
          onCheckedChange={setHideUnavailableHotkeys}
        />
      </div>
    </div>
  );
}
