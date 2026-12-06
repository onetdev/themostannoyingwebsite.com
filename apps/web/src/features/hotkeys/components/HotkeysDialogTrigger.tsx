'use client';

import { useTranslations } from 'next-intl';
import { useRuntimeStore } from '@/stores';

/**
 * Footer entry point. It works even when global hotkeys are disabled, so the
 * accessibility switches remain reachable.
 */
export function HotkeysDialogTrigger() {
  const t = useTranslations('hotkeys');
  const showHotkeysModal = useRuntimeStore((state) => state.showHotkeysModal);

  return (
    <button
      type="button"
      className="text-primary hover:text-primary-alt cursor-pointer text-xs hover:underline"
      onClick={showHotkeysModal}
      aria-haspopup="dialog"
      data-track="hotkeys:open"
    >
      {t('trigger')}
    </button>
  );
}
