'use client';

import { Badge, Button, Card, CardContent, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  type GameState,
  getAutomationRequirementProgress,
  getDerivedStats,
  getUpgradeCost,
  LOAN_GARNISH_RATE,
  LOAN_MILESTONES,
  LOAN_PRINCIPAL,
  UPGRADE_ORDER,
} from '../game';

interface GameSidePanelProps {
  state: GameState;
  onReset: () => void;
}

function UpgradeList({ state }: Pick<GameSidePanelProps, 'state'>) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {UPGRADE_ORDER.map((id) => {
        const level = state.upgrades[id];
        const isMaxed = level >= EGG_TOWER_MAX_UPGRADE_LEVEL;
        const cost = getUpgradeCost(id, level);
        const bank = state.purchaseBanks[`upgrade-${id}`] ?? 0;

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
            {isMaxed ? (
              <Badge variant="secondary" className="w-fit text-xs">
                {t('upgrades.maxed')}
              </Badge>
            ) : (
              <>
                <Progress
                  value={Math.min(bank, cost)}
                  max={cost}
                  aria-label={t('upgrades.saveProgress', {
                    cost: formatCurrency(cost),
                  })}
                />
                <span className="text-muted-foreground text-xs">
                  {t('upgrades.saveProgress', {
                    cost: formatCurrency(cost),
                  })}
                </span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PlotList({ state }: Pick<GameSidePanelProps, 'state'>) {
  const t = useTranslations('eggTower');
  const derived = getDerivedStats(state.upgrades);

  return (
    <div className="flex flex-col gap-2">
      {state.coops.map((coop, index) => (
        <div
          key={coop.id}
          className="border-border flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
          data-testid={`egg-tower-plot-${index}`}
        >
          <span>
            {coop.unlocked
              ? t('plots.active', { number: index + 1 })
              : t('plots.locked', { number: index + 1 })}
          </span>
          <Badge variant="outline">
            {coop.unlocked
              ? t('plots.hens', {
                  count: coop.hens,
                  capacity: derived.henCapacity,
                })
              : formatCurrency(coop.bank)}
          </Badge>
        </div>
      ))}
    </div>
  );
}

function AutomationList({ state }: Pick<GameSidePanelProps, 'state'>) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {AUTOMATION_ORDER.map((id) => {
        const unlocked = state.automation[id];
        const definition = AUTOMATION_DEFINITIONS[id];
        const requirement = getAutomationRequirementProgress(state.stats, id);
        const bank = state.purchaseBanks[`automation-${id}`] ?? 0;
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
                  : requirement.met
                    ? t('automation.hireCost', {
                        cost: formatCurrency(definition.cost),
                      })
                    : t('automation.locked')}
              </Badge>
            </div>
            <p className="text-muted-foreground text-xs">
              {t(`automation.${id}.description` as const)}
            </p>
            <p className="text-muted-foreground text-xs">
              {t('automation.wage', {
                wage: formatCurrency(definition.wagePerMinute),
              })}
            </p>
            {unlocked ? null : (
              <>
                <Progress
                  value={Math.min(requirement.current, requirement.target)}
                  max={requirement.target}
                  aria-label={requirementLabel}
                />
                <span className="text-muted-foreground text-xs">
                  {requirementLabel}
                </span>
                {requirement.met ? (
                  <Progress
                    value={Math.min(bank, definition.cost)}
                    max={definition.cost}
                    aria-label={t('automation.hireCost', {
                      cost: formatCurrency(definition.cost),
                    })}
                  />
                ) : null}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LoanCard({ state }: Pick<GameSidePanelProps, 'state'>) {
  const t = useTranslations('eggTower');
  const paidOff = state.loan.remaining <= 0;
  const ratePercent = Math.round(LOAN_GARNISH_RATE * 100);
  const lastReached = state.loan.milestonesReached - 1;
  const lastMilestone =
    lastReached >= 0 ? LOAN_MILESTONES[lastReached] : undefined;

  return (
    <Card className="gap-4 py-4" data-testid="egg-tower-loan">
      <CardContent className="flex flex-col gap-2 px-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{t('loan.title')}</h2>
          <Badge variant={paidOff ? 'default' : 'outline'}>
            {paidOff
              ? t('loan.paidOff')
              : t('loan.remaining', {
                  remaining: formatCurrency(state.loan.remaining),
                })}
          </Badge>
        </div>
        <Progress
          value={state.loan.paid}
          max={LOAN_PRINCIPAL}
          aria-label={t('loan.title')}
        />
        <span className="text-muted-foreground">
          {t('hud.paid', {
            paid: formatCurrency(state.loan.paid),
            principal: formatCurrency(LOAN_PRINCIPAL),
          })}
          {lastMilestone
            ? ` · ${t('loan.milestoneReached', {
                name: t(`loan.milestone.${lastMilestone.id}` as const),
              })}`
            : null}
        </span>
        <span className="text-muted-foreground">
          {t('loan.garnish', { rate: ratePercent })}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LOAN_MILESTONES.map((milestone, index) => {
            const reached = state.loan.milestonesReached > index;
            return (
              <Badge
                key={milestone.id}
                variant={reached ? 'default' : 'outline'}
                data-testid={`egg-tower-milestone-${milestone.id}`}
              >
                {t(`loan.milestone.${milestone.id}` as const)}
              </Badge>
            );
          })}
        </div>
      </CardContent>
    </Card>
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

export function GameSidePanel({ state, onReset }: GameSidePanelProps) {
  const t = useTranslations('eggTower');
  const [isUpgradesOpen, setIsUpgradesOpen] = useState(false);

  return (
    <aside className="flex flex-col gap-3">
      <p
        className="bg-muted/50 text-muted-foreground rounded-lg px-3 py-2 text-xs"
        data-testid="egg-tower-map-hint"
      >
        {t('game.mapHint')}
      </p>

      <LoanCard state={state} />

      <Card className="gap-4 py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <h2 className="text-sm font-semibold">{t('plots.title')}</h2>
          <PlotList state={state} />
        </CardContent>
      </Card>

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
          {isUpgradesOpen ? <UpgradeList state={state} /> : null}
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <h2 className="text-sm font-semibold">{t('automation.title')}</h2>
          <AutomationList state={state} />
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
