'use client';

import { Button } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import type { ReactNode } from 'react';
import type { GameState, LoanOfferId } from '#/game';
import type { AutomationId } from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';

export type OverlayPanelId =
  'loan' | 'farm' | 'staff' | 'goals' | 'progress' | 'sound' | 'help';

export interface PanelProps {
  state: GameState;
}

export interface SoundPanelProps {
  musicVolume: number;
  sfxVolume: number;
  onMusicVolumeChange?: (volume: number) => void;
  onSfxVolumeChange?: (volume: number) => void;
  onResetVolumes?: () => void;
  /** Global audio on/off (same flag as the site sound preference). */
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

export interface GameInfoPanelProps extends PanelProps, SoundPanelProps {
  panel: OverlayPanelId;
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee?: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
  onClaimGoal?: () => void;
}

export function SectionCard({
  children,
  testId,
}: {
  children: ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="border-border flex flex-col gap-2 rounded-lg border p-3 text-xs"
      data-testid={testId}
    >
      {children}
    </div>
  );
}

export function BankedPadRefund({
  stationId,
  bank,
  onRefundPad,
}: {
  stationId: string;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations();
  if (bank <= 0) {
    return null;
  }
  const formatted = formatCurrency(bank);
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2"
      data-testid={`egg-tower-banked-${stationId}`}
    >
      <span className="text-muted-foreground">
        {t('buildings.banked', { amount: formatted })}
      </span>
      {onRefundPad ? (
        <Button
          type="button"
          size="xs"
          variant="outline"
          aria-label={t('buildings.refundLabel', { amount: formatted })}
          onClick={() => onRefundPad(stationId)}
          data-testid={`egg-tower-refund-${stationId}`}
        >
          {t('buildings.refund')}
        </Button>
      ) : null}
    </div>
  );
}
