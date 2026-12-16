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
import { useTranslations } from 'next-intl';
import { useHotkeyScopesState } from '@/platform/keyboard';
import { useHotkeyRows } from '../hooks/useHotkeyRows';
import { HotkeysAccessibilitySettings } from './HotkeysAccessibilitySettings';
import { HotkeysList } from './HotkeysList';
import { HotkeysPlatformPicker } from './HotkeysPlatformPicker';

function HotkeysDialogBody() {
  const t = useTranslations('hotkeys');
  const { groups, platform, setPlatform } = useHotkeyRows();
  const { exclusive } = useHotkeyScopesState();
  const hasGroups = groups.length > 0;

  return (
    <>
      <div className="-mx-6 flex min-h-0 flex-col gap-4 overflow-x-hidden overflow-y-auto px-6">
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
        {hasGroups ? (
          <HotkeysList groups={groups} />
        ) : (
          <p className="text-muted-foreground text-sm">
            {t('notices.noAvailable')}
          </p>
        )}
        <Separator />
        <HotkeysAccessibilitySettings />
      </div>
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
        className="grid max-h-[85dvh] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl lg:max-w-4xl"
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
