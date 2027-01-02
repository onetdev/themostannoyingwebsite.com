'use client';

import type { IconAliaseKey } from '@maw/ui-lib';
import { AutomationList } from './overlays/automation-list';
import { BuildingsPanel } from './overlays/buildings/buildings-panel';
import { CompanionsPanel } from './overlays/companions-panel';
import { GoalsPanel } from './overlays/goals-panel';
import { HelpPanel } from './overlays/help-panel';
import { LoanPanel } from './overlays/loan-panel';
import { ProgressPanel } from './overlays/progress/progress-panel';
import type { GameInfoPanelProps, OverlayPanelId } from './overlays/shared';
import { SoundPanel } from './overlays/sound-panel';

export type {
  GameInfoPanelProps,
  OverlayPanelId,
  SoundPanelProps,
} from './overlays/shared';

export const OVERLAY_PANELS: readonly {
  id: OverlayPanelId;
  icon: IconAliaseKey;
}[] = [
  { id: 'loan', icon: 'sackDollar' },
  { id: 'farm', icon: 'warehouse' },
  { id: 'staff', icon: 'users' },
  { id: 'goals', icon: 'trophy' },
  { id: 'progress', icon: 'chartLine' },
  { id: 'sound', icon: 'volumeHigh' },
  { id: 'help', icon: 'info' },
  { id: 'tree', icon: 'sitemap' },
  { id: 'companions', icon: 'heart' },
];

const PANEL_TITLES: Record<OverlayPanelId, string> = {
  loan: 'loan.title',
  farm: 'buildings.title',
  staff: 'automation.title',
  goals: 'goals.title',
  progress: 'progress.title',
  sound: 'game.soundTitle',
  help: 'game.helpTitle',
  tree: 'purchases.tree.title',
  companions: 'companions.title',
};

export function GameInfoPanel({
  state,
  panel,
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  onRefundPad,
  onBuyStation,
  onClaimGoal,
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
  soundEnabled,
  onToggleSound,
}: GameInfoPanelProps) {
  switch (panel) {
    case 'tree':
      return null;
    case 'companions':
      return (
        <CompanionsPanel
          state={state}
          onFireEmployee={onFireEmployee}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
        />
      );
    case 'loan':
      return (
        <LoanPanel
          state={state}
          onTakeLoan={onTakeLoan}
          onRepayLoan={onRepayLoan}
        />
      );
    case 'farm':
      return (
        <BuildingsPanel
          state={state}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
        />
      );
    case 'staff':
      return (
        <AutomationList
          state={state}
          onFireEmployee={onFireEmployee}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
        />
      );
    case 'goals':
      return <GoalsPanel state={state} onClaimGoal={onClaimGoal} />;
    case 'progress':
      return <ProgressPanel state={state} />;
    case 'sound':
      return (
        <SoundPanel
          musicVolume={musicVolume}
          sfxVolume={sfxVolume}
          onMusicVolumeChange={onMusicVolumeChange}
          onSfxVolumeChange={onSfxVolumeChange}
          onResetVolumes={onResetVolumes}
          soundEnabled={soundEnabled}
          onToggleSound={onToggleSound}
        />
      );
    case 'help':
      return <HelpPanel />;
  }
}

export function overlayPanelTitle(
  panel: OverlayPanelId,
  t: (key: string) => string,
): string {
  return t(PANEL_TITLES[panel]);
}
