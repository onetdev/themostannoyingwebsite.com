import en from '@/i18n/messages/en';
import { appHotkeys } from './app-hotkeys';

function resolveMessage(path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }

    return (value as Record<string, unknown>)[part];
  }, en);
}

describe('appHotkeys', () => {
  it.each(Object.values(appHotkeys))(
    'resolves the display metadata for $id',
    (hotkey) => {
      expect(hotkey.hotkey).not.toBeNull();
      expect(typeof resolveMessage(hotkey.meta?.name ?? '')).toBe('string');
      expect(typeof resolveMessage(hotkey.meta?.group ?? '')).toBe('string');

      if (hotkey.meta?.description) {
        expect(typeof resolveMessage(hotkey.meta.description)).toBe('string');
      }
    },
  );
});
