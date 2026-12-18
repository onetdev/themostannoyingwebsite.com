'use client';

import { Button } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';

interface ResetFarmDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResetFarmDialog({ onCancel, onConfirm }: ResetFarmDialogProps) {
  const t = useTranslations('eggTower');
  const tCommon = useTranslations('common');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="egg-tower-reset-title"
        className="bg-card w-full max-w-sm rounded-xl border p-5 shadow-lg"
        data-testid="egg-tower-reset-dialog"
      >
        <h2 id="egg-tower-reset-title" className="text-base font-semibold">
          {t('game.resetConfirmTitle')}
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          {t('game.resetConfirmDescription')}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            data-testid="egg-tower-reset-cancel"
          >
            {tCommon('action.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            data-testid="egg-tower-reset-confirm"
          >
            {tCommon('action.confirm')}
          </Button>
        </div>
      </div>
    </div>
  );
}
