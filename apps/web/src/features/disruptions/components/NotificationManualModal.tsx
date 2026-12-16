'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useEvent } from '@/platform/react';

type ManualModalProps = {
  visible?: boolean;
  onDismiss: () => void;
};

export function NotificationManualModal({
  visible = false,
  onDismiss,
}: ManualModalProps) {
  const t = useTranslations();

  useEvent('ui:modal:dismiss-signaled', onDismiss, visible);

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && onDismiss()}>
      <DialogContent
        showCloseButton={false}
        className="top-5 translate-y-0"
        data-track-section="user:notification-prompt"
      >
        <DialogHeader>
          <DialogTitle>{t('disruptions.notification.modal.title')}</DialogTitle>
          <DialogDescription>
            {t('disruptions.notification.modal.description')}
          </DialogDescription>
        </DialogHeader>
        <Button
          onClick={onDismiss}
          className="mt-3"
          data-track="notification-prompt:dismiss"
        >
          {t('common.action.dismiss')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
