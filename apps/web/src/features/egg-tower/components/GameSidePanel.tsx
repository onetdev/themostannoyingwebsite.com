'use client';

import { Badge, Button, Card, CardContent, Progress } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  canUnlockAutomation,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  type GameState,
  getAutomationRequirementProgress,
  getUpgradeCost,
  UPGRADE_ORDER,
  type UpgradeId,
} from '../game';

interface GameSidePanelProps {
  state: GameState;
  onUpgrade: (id: UpgradeId) => void;
  onUnlockAutomation: (id: AutomationId) => void;
  onReset: () => void;
}

function UpgradeList({
  state,
  onUpgrade,
}: Pick<GameSidePanelProps, 'state' | 'onUpgrade'>) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {UPGRADE_ORDER.map((id) => {
        const level = state.upgrades[id];
        const isMaxed = level >= EGG_TOWER_MAX_UPGRADE_LEVEL;
        const cost = getUpgradeCost(id, level);
        const canAfford = state.coins >= cost && !isMaxed;

        return (
          <div
            key={id}
            className="border-border flex flex-col gap-1.5 rounded-lg border p-3"
            data-testid={`egg-tower-upgrade-${id}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {t(`upgrades.${id}.label` as const)}
              </span>
              <Badge variant="outline">{t('upgrades.level', { level })}</Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {t(`upgrades.${id}.description` as const)}
            </p>
            <Button
              type="button"
              size="sm"
              variant={canAfford ? 'default' : 'outline'}
              disabled={!canAfford}
              onClick={() => onUpgrade(id)}
              data-testid={`egg-tower-buy-${id}`}
            >
              {isMaxed ? t('upgrades.maxed') : t('upgrades.buyFor', { cost })}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

function AutomationList({
  state,
  onUnlockAutomation,
}: Pick<GameSidePanelProps, 'state' | 'onUnlockAutomation'>) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {AUTOMATION_ORDER.map((id) => {
        const unlocked = state.automation[id];
        const definition = AUTOMATION_DEFINITIONS[id];
        const requirement = getAutomationRequirementProgress(state.stats, id);
        const canUnlock = canUnlockAutomation(state, id);
        const isLocked = !unlocked && !canUnlock;
        const requirementLabel = t('automation.requirement', {
          current: requirement.current,
          target: requirement.target,
          stat: t(`progress.${definition.requirement.stat}`),
        });

        return (
          <div
            key={id}
            className="border-border flex flex-col gap-1.5 rounded-lg border p-3"
            data-testid={`egg-tower-automation-${id}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {t(`automation.${id}.label` as const)}
              </span>
              <Badge variant={unlocked ? 'default' : 'outline'}>
                {unlocked
                  ? t('automation.active')
                  : isLocked
                    ? t('automation.locked')
                    : t('automation.unlockFor', { cost: definition.cost })}
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {t(`automation.${id}.description` as const)}
            </p>
            {!unlocked ? (
              <>
                <Progress
                  value={Math.min(requirement.current, requirement.target)}
                  max={requirement.target}
                  aria-label={requirementLabel}
                />
                <span className="text-muted-foreground text-xs">
                  {requirementLabel}
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={!canUnlock}
                  onClick={() => onUnlockAutomation(id)}
                  data-testid={`egg-tower-unlock-${id}`}
                >
                  {canUnlock
                    ? t('automation.unlockFor', { cost: definition.cost })
                    : t('automation.locked')}
                </Button>
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function ProgressCard({ state }: Pick<GameSidePanelProps, 'state'>) {
  const t = useTranslations('eggTower');

  return (
    <Card className="gap-4 py-4">
      <CardContent className="flex flex-col gap-2 px-4 text-xs">
        <h2 className="text-sm font-semibold">{t('progress.title')}</h2>
        <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
          <span>
            {t('progress.eggsLaid')}: {state.stats.eggsLaid}
          </span>
          <span>
            {t('progress.eggsCollected')}: {state.stats.eggsCollected}
          </span>
          <span>
            {t('progress.eggsCooked')}: {state.stats.eggsCooked}
          </span>
          <span>
            {t('progress.eggsSold')}: {state.stats.eggsSold}
          </span>
          <span>
            {t('progress.customersServed')}: {state.stats.customersServed}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function GameSidePanel({
  state,
  onUpgrade,
  onUnlockAutomation,
  onReset,
}: GameSidePanelProps) {
  const t = useTranslations('eggTower');
  const [isUpgradesOpen, setIsUpgradesOpen] = useState(true);

  return (
    <aside className="flex flex-col gap-3">
      <Card className="gap-4 py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t('upgrades.title')}</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsUpgradesOpen((open) => !open)}
              aria-expanded={isUpgradesOpen}
            >
              {isUpgradesOpen ? t('upgrades.hide') : t('upgrades.show')}
            </Button>
          </div>
          {isUpgradesOpen ? (
            <UpgradeList state={state} onUpgrade={onUpgrade} />
          ) : null}
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <h2 className="text-sm font-semibold">{t('automation.title')}</h2>
          <AutomationList
            state={state}
            onUnlockAutomation={onUnlockAutomation}
          />
        </CardContent>
      </Card>

      <ProgressCard state={state} />

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onReset}
        data-testid="egg-tower-reset"
      >
        {t('game.restart')}
      </Button>
    </aside>
  );
}
