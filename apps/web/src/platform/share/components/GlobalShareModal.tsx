'use client';

import { ShareModal as ShareModalUI } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';

import { useEvent } from '@/platform/react';
import { useRuntimeStore } from '@/stores';

export function GlobalShareModal() {
  const { shareModalData, setShareModalData } = useRuntimeStore();
  const t = useTranslations();

  useEvent(
    'ui:modal:dismiss-signaled',
    () => setShareModalData({ visible: false }),
    shareModalData.visible,
  );

  const texts = {
    title: t('common.share.modal.title'),
    description: t('common.share.modal.description'),
    labels: {
      email: t('common.social.email'),
      facebook: t('common.social.facebook'),
      x: t('common.social.twitter'),
    },
  };

  return (
    <ShareModalUI
      show={shareModalData.visible}
      onClose={() => setShareModalData({ visible: false })}
      url={shareModalData.url}
      section="share:modal"
      texts={texts}
    />
  );
}
