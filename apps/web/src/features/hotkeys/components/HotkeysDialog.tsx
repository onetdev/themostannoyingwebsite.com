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
  Separator,
} from '@maw/ui-lib';
import { useHotkeyScopesState } from '@tanstack/react-hotkeys';
import { useTranslations } from 'next-intl';
import { useHotkeyRows } from '../hooks/useHotkeyRows';
import { HotkeysAccessibilitySettings } from './HotkeysAccessibilitySettings';
import { HotkeysList } from './HotkeysList';
import { HotkeysPlatformPicker } from './HotkeysPlatformPicker';

function HotkeysDialogBody() {
  const t = useTranslations('hotkeys');
  const { groups, platform, setPlatform } = useHotkeyRows();
  const { exclusive } = useHotkeyScopesState();

  return (
    <>
      <HotkeysPlatformPicker
        platform={platform}
        onPlatformChange={setPlatform}
      />
      <Separator />
      {exclusive && (
        <p className="text-muted-foreground text-xs">
          {t('notices.exclusiveScope')}
        </p>
      )}
      <HotkeysList groups={groups} />
      <Separator />
      <HotkeysAccessibilitySettings />
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          {t('close')}
        </DialogClose>
      </DialogFooter>
    </>
  );
}

export type HotkeysDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function HotkeysDialog({ open, onOpenChange }: HotkeysDialogProps) {
  const t = useTranslations('hotkeys');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl lg:max-w-4xl"
        data-testid="hotkeys-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        {open ? <HotkeysDialogBody /> : null}
      </DialogContent>
    </Dialog>
  );
}
