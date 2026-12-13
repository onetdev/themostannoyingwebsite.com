'use client';

import { CopyMarker } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { type PropsWithChildren, useEffect } from 'react';
import { PageTitleGlitch } from '@/features/disruptions/components/PageTitleGlitch';
import {
  useDisableContextMenu,
  useNavigationHistoryClutter,
  usePreventLeaving,
} from '@/features/disruptions/hooks';
import { NewsletterModalTrigger } from '@/features/marketing/components/NewsletterModalTrigger';
import { useAdblockerDetector } from '@/features/marketing/hooks';
import { useEventHistoryListener } from '@/features/monitoring/hooks';
import { RatingDialogTrigger } from '@/features/support/components/RatingDialogTrigger';
import { NotificationPromptTrigger } from '@/features/user/components/NotificationPromptTigger';
import { emit } from '@/platform/events/event-bus';
import { SilentErrorBoundary } from '@/platform/react';
import { useExperimentPreferencesStore, useUserGrantsStore } from '@/stores';

export function ClientPainContainer({ children }: PropsWithChildren) {
  const t = useTranslations();
  const clipboardMarker = useExperimentPreferencesStore(
    (state) => state.flags.clipboardMarker,
  );

  useNavigationHistoryClutter();
  useDisableContextMenu();
  useAdblockerDetector();
  usePreventLeaving();
  useEventHistoryListener();

  const syncPermissions = useUserGrantsStore((state) => state.syncPermissions);
  useEffect(() => {
    syncPermissions();
  }, [syncPermissions]);

  const handleCopy = () => emit('global-text:copied');
  const copyMarkerText = {
    readMoreAt: t('common.app.readMoreAt'),
  };

  return (
    <>
      <SilentErrorBoundary name="pain:page-title-glitch">
        <PageTitleGlitch />
      </SilentErrorBoundary>
      <SilentErrorBoundary name="pain:newsletter-modal-trigger">
        <NewsletterModalTrigger />
      </SilentErrorBoundary>
      <SilentErrorBoundary name="pain:notification-prompt-trigger">
        <NotificationPromptTrigger />
      </SilentErrorBoundary>
      <SilentErrorBoundary name="pain:rating-dialog-trigger">
        <RatingDialogTrigger />
      </SilentErrorBoundary>
      <CopyMarker
        enabled={clipboardMarker}
        text={copyMarkerText}
        onCopy={handleCopy}
      >
        {children}
      </CopyMarker>
    </>
  );
}
