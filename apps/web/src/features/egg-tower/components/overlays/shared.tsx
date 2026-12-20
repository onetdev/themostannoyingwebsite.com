'use client';

import type { ReactNode } from 'react';
import type { AutomationId, GameState, LoanOfferId } from '../../game';

export type OverlayPanelId =
  'loan' | 'farm' | 'staff' | 'progress' | 'sound' | 'help';

export interface PanelProps {
  state: GameState;
}

export interface SoundPanelProps {
  musicVolume: number;
  sfxVolume: number;
  onMusicVolumeChange?: (volume: number) => void;
  onSfxVolumeChange?: (volume: number) => void;
  onResetVolumes?: () => void;
}

export interface GameInfoPanelProps extends PanelProps, SoundPanelProps {
  panel: OverlayPanelId;
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
  onFireEmployee?: (id: AutomationId) => void;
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
