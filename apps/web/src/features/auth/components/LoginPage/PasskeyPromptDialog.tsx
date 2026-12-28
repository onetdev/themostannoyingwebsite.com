'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Spinner,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { PASSKEY_FAIL_DELAY_MS } from '../../oauth-providers';
import {
  type PasskeyStatus,
  transitionPasskeyStatus,
} from '../../state-machine/passkey-status';

interface PasskeyPromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PasskeyPromptDialog({
  open,
  onOpenChange,
}: PasskeyPromptDialogProps) {
  const t = useTranslations();
  const [status, setStatus] = useState<PasskeyStatus>('prompt');

  useEffect(() => {
    if (!open) {
      setStatus((current) => transitionPasskeyStatus(current, 'CLOSE'));
    }
  }, [open]);

  useEffect(() => {
    if (status !== 'verifying') {
      return;
    }

    const timer = setTimeout(() => {
      setStatus((current) => transitionPasskeyStatus(current, 'VERIFY_FAILED'));
    }, PASSKEY_FAIL_DELAY_MS);

    return () => clearTimeout(timer);
  }, [status]);

  const isVerifying = status === 'verifying';
  const hasError = status === 'error';
  const primaryLabel = hasError
    ? t('auth.login.passkey.tryAgain')
    : t('auth.login.passkey.usePasskey');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md"
        data-track-section="auth:login"
      >
        <DialogHeader className="items-center text-center">
          <div className="border-border bg-primary/10 text-primary flex size-14 items-center justify-center rounded-full border shadow-inner">
            <Icon icon="fingerprint" className="size-7" />
          </div>
          <span className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
            {t('auth.login.passkey.dialogEyebrow')}
          </span>
          <DialogTitle className="text-xl leading-tight">
            {t('auth.login.passkey.dialogTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('auth.login.passkey.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted/50 border-border/70 flex items-center gap-3 rounded-lg border p-3">
          <div className="bg-background flex size-9 items-center justify-center rounded-md border border-border">
            <Icon icon="lock" className="text-muted-foreground size-4" />
          </div>
          <span className="flex-1 text-sm font-medium">
            {t('auth.login.passkey.deviceLabel')}
          </span>
          {isVerifying && <Spinner className="text-primary size-5" />}
          {hasError && (
            <Icon icon="failed" className="text-destructive size-5" />
          )}
        </div>

        {hasError && (
          <p role="alert" className="text-destructive text-sm">
            {t('auth.login.passkey.error')}
          </p>
        )}

        <DialogFooter className="flex-row flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t('common.action.cancel')}
          </Button>
          <Button
            type="button"
            onClick={() =>
              setStatus((current) => transitionPasskeyStatus(current, 'SUBMIT'))
            }
            disabled={isVerifying}
          >
            {isVerifying && <Spinner className="size-4" />}
            {isVerifying ? t('auth.login.passkey.verifying') : primaryLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
