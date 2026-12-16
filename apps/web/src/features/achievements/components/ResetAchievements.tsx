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
import { useAchievementsStore } from '../stores';

export function ResetAchievements() {
  const t = useTranslations();
  const { achievements, resetAchievements } = useAchievementsStore();
  const [isOpen, setIsOpen] = useState(false);

  useEvent('ui:modal:dismiss-signaled', () => setIsOpen(false), isOpen);

  const onConfirm = useCallback(() => {
    resetAchievements();
    setIsOpen(false);
  }, [resetAchievements]);

  const hasAnyAchievements = Object.keys(achievements).length > 0;

  if (!hasAnyAchievements) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            data-track="achievements:reset"
          />
        }
      >
        {t('achievements.reset.button')}
      </DialogTrigger>
      <DialogContent data-track-section="achievements:reset">
        <DialogHeader>
          <DialogTitle>{t('achievements.reset.confirmTitle')}</DialogTitle>
          <DialogDescription>
            {t('achievements.reset.confirmDescription')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose
            render={
              <Button
                variant="outline"
                className="whitespace-break-spaces basis-1 h-auto grow"
                data-track="achievements:reset-cancel"
              />
            }
          >
            {t('achievements.reset.cancelAction')}
          </DialogClose>
          <Button
            variant="destructive"
            onClick={onConfirm}
            className="whitespace-break-spaces basis-1 h-auto grow"
            data-track="achievements:reset-confirm"
          >
            {t('achievements.reset.confirmAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
