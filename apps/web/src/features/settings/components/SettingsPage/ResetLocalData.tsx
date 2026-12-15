'use client';

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useEvent } from '@/platform/react';

export function ResetLocalData() {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);

  useEvent('ui:modal:dismiss-signaled', () => setIsOpen(false), isOpen);

  const onConfirm = useCallback(() => {
    window.localStorage.clear();
    window.location.reload();
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            data-testid="reset-local-data"
            className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            data-track="settings:privacy:clear-local-data"
          />
        }
      >
        {t('settings.privacy.localData.clear')}
      </DialogTrigger>
      <DialogContent data-track-section="settings:privacy">
        <DialogHeader>
          <DialogTitle>
            {t('settings.privacy.localData.confirmTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('settings.privacy.localData.confirmDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose
            render={
              <Button
                variant="outline"
                className="h-auto grow basis-1 whitespace-break-spaces"
                data-track="settings:privacy:clear-local-data-cancel"
              />
            }
          >
            {t('common.action.cancel')}
          </DialogClose>
          <Button
            variant="destructive"
            onClick={onConfirm}
            className="h-auto grow basis-1 whitespace-break-spaces"
            data-testid="reset-local-data-confirm"
            data-track="settings:privacy:clear-local-data-confirm"
          >
            {t('settings.privacy.localData.confirmAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
