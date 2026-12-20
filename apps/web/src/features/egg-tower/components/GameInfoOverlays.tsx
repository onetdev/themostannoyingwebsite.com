'use client';

import {
  Badge,
  Button,
  Icon,
  type IconAliaseKey,
  Progress,
  Slider,
} from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  canTakeLoan,
  DATA_CENTER_MAX_LEVEL,
  type GameState,
  getAutomationRequirementProgress,
  getCoopEggCapacity,
  getDataCenterCost,
  getHenCapacity,
  getLoanOfferState,
  getTotalLoanRemaining,
  getUpgradeCost,
  getUpgradeMaxLevel,
  LOAN_OFFER_ORDER,
  LOAN_OFFERS,
  type LoanOfferId,
  UPGRADE_ORDER,
  type UpgradeId,
} from '../game';

export type OverlayPanelId =
  'loan' | 'farm' | 'staff' | 'progress' | 'sound' | 'help';

interface PanelProps {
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

const UPGRADE_ICONS: Record<UpgradeId, IconAliaseKey> = {
  worker: 'basket',
  market: 'store',
  kitchen: 'kitchen',
  queue: 'peopleLine',
  coldCellar: 'warehouse',
  irrigation: 'flask',
  guardDog: 'heart',
  marketing: 'tags',
  bakery: 'fire',
  dairy: 'mugHot',
};

const AUTOMATION_ICONS: Record<AutomationId, IconAliaseKey> = {
  autoCollector: 'egg',
  autoCook: 'kitchen',
  marketRunner: 'truck',
  autoTrash: 'trash',
  farmhand: 'basket',
  harvester: 'truck',
};

function SectionCard({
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

function UpgradeList({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {UPGRADE_ORDER.map((id) => {
        const level = state.upgrades[id];
        const maxLevel = getUpgradeMaxLevel(id);
        const isMaxed = level >= maxLevel;
        const cost = getUpgradeCost(id, level);
        const bank = state.purchaseBanks[`upgrade-${id}`] ?? 0;

        return (
          <SectionCard key={id} testId={`egg-tower-upgrade-${id}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Icon
                  icon={UPGRADE_ICONS[id]}
                  aria-hidden
                  className="text-muted-foreground size-3.5 shrink-0"
                />
                <span className="truncate">
                  {t(`upgrades.${id}.label` as const)}
                </span>
              </span>
              <Badge variant="outline">
                {t('upgrades.level', { level, max: maxLevel })}
              </Badge>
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
          </SectionCard>
        );
      })}
    </div>
  );
}

function PlotList({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-3">
      {state.coops.map((coop, index) => (
        <SectionCard key={coop.id} testId={`egg-tower-plot-${index}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Icon
                icon="warehouse"
                aria-hidden
                className="text-muted-foreground size-3.5 shrink-0"
              />
              {coop.unlocked
                ? t('plots.active', { number: index + 1 })
                : t('plots.locked', { number: index + 1 })}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {coop.unlocked ? (
                <Badge variant="outline">
                  {t('plots.quota', { level: coop.quotaLevel })}
                </Badge>
              ) : null}
              {coop.unlocked ? (
                <Badge variant="outline">
                  {t('plots.storage', { level: coop.storageLevel })}
                </Badge>
              ) : null}
              {coop.unlocked ? null : (
                <Badge variant="outline">{formatCurrency(coop.bank)}</Badge>
              )}
            </div>
          </div>
          {coop.unlocked ? (
            <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <span>
                {t('plots.hens', {
                  count: coop.hens,
                  capacity: getHenCapacity(coop.quotaLevel),
                })}
              </span>
              <span>
                {t('plots.eggs', {
                  count: coop.eggs + coop.rotten,
                  capacity: getCoopEggCapacity(coop.storageLevel),
                })}
              </span>
              {coop.rotten > 0 ? (
                <span className="text-error">
                  {t('plots.rotten', { count: coop.rotten })}
                </span>
              ) : null}
            </div>
          ) : null}
        </SectionCard>
      ))}
    </div>
  );
}

interface AutomationRowProps {
  state: GameState;
  id: AutomationId;
  onFireEmployee?: (id: AutomationId) => void;
}

function AutomationRow({ state, id, onFireEmployee }: AutomationRowProps) {
  const t = useTranslations('eggTower');
  const hired = state.automation[id];
  const definition = AUTOMATION_DEFINITIONS[id];
  const requirement = getAutomationRequirementProgress(state.stats, id);
  const bank = state.purchaseBanks[`automation-${id}`] ?? 0;
  const label = t(`automation.${id}.label` as const);
  const requirementLabel = t('automation.requirement', {
    current: requirement.current,
    target: requirement.target,
    stat: t(`progress.${definition.requirement.stat}` as const),
  });

  return (
    <SectionCard testId={`egg-tower-automation-${id}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <Icon
            icon={AUTOMATION_ICONS[id]}
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          <span className="truncate">{label}</span>
        </span>
        <Badge variant={hired ? 'default' : 'outline'}>
          {hired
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
      {hired ? (
        onFireEmployee ? (
          <Button
            type="button"
            variant="destructive"
            size="xs"
            className="w-fit"
            aria-label={t('automation.fireLabel', { name: label })}
            onClick={() => onFireEmployee(id)}
            data-testid={`egg-tower-fire-${id}`}
          >
            <Icon icon="userMinus" aria-hidden className="size-3" />
            {t('automation.fire')}
          </Button>
        ) : null
      ) : (
        <AutomationRequirement
          bank={bank}
          cost={definition.cost}
          requirement={requirement}
          requirementLabel={requirementLabel}
        />
      )}
    </SectionCard>
  );
}

function AutomationRequirement({
  bank,
  cost,
  requirement,
  requirementLabel,
}: {
  bank: number;
  cost: number;
  requirement: { current: number; target: number; met: boolean };
  requirementLabel: string;
}) {
  const t = useTranslations('eggTower');
  return (
    <>
      <Progress
        value={Math.min(requirement.current, requirement.target)}
        max={requirement.target}
        aria-label={requirementLabel}
      />
      <span className="text-muted-foreground text-xs">{requirementLabel}</span>
      {requirement.met ? (
        <Progress
          value={Math.min(bank, cost)}
          max={cost}
          aria-label={t('automation.hireCost', {
            cost: formatCurrency(cost),
          })}
        />
      ) : null}
    </>
  );
}

function AutomationList({
  state,
  onFireEmployee,
}: PanelProps & { onFireEmployee?: (id: AutomationId) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {AUTOMATION_ORDER.map((id) => (
        <AutomationRow
          key={id}
          state={state}
          id={id}
          onFireEmployee={onFireEmployee}
        />
      ))}
    </div>
  );
}

function LoanOfferCard({
  state,
  offerId,
  onTakeLoan,
  onRepayLoan,
}: PanelProps & {
  offerId: LoanOfferId;
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
}) {
  const t = useTranslations('eggTower');
  const offer = LOAN_OFFERS[offerId];
  const taken = getLoanOfferState(state, offerId);
  const isActive = taken !== undefined && taken.remaining > 0.005;
  const isPaidOff = taken !== undefined && taken.remaining <= 0.005;
  const canTake = canTakeLoan(state, offerId);
  const ratePercent = Math.round(offer.garnishRate * 100);

  return (
    <SectionCard testId={`egg-tower-loan-${offerId}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Icon icon="sackDollar" aria-hidden className="size-4 shrink-0" />
          <span className="break-words">
            {t(`loan.offer.${offerId}.label` as const)}
          </span>
        </span>
        <Badge
          variant={isActive ? 'outline' : isPaidOff ? 'default' : 'secondary'}
        >
          {isActive
            ? t('loan.remaining', {
                remaining: formatCurrency(taken.remaining),
              })
            : isPaidOff
              ? t('loan.paidOffBadge')
              : formatCurrency(offer.principal)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {t(`loan.offer.${offerId}.description` as const)}
      </p>
      <span className="text-muted-foreground">
        {t('loan.garnish', { rate: ratePercent })}
      </span>
      {taken ? (
        <>
          <Progress
            value={taken.paid}
            max={offer.principal}
            aria-label={t('loan.principal', {
              principal: formatCurrency(offer.principal),
            })}
          />
          <span className="text-muted-foreground">
            {t('hud.paid', {
              paid: formatCurrency(taken.paid),
              principal: formatCurrency(offer.principal),
            })}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {offer.milestones.map((milestone, index) => {
              const reached = taken.milestonesReached > index;
              return (
                <Badge
                  key={milestone.id}
                  variant={reached ? 'default' : 'outline'}
                  data-testid={`egg-tower-milestone-${offerId}-${milestone.id}`}
                >
                  {t(`loan.milestone.${milestone.id}` as const)}
                </Badge>
              );
            })}
          </div>
        </>
      ) : null}
      {canTake && onTakeLoan ? (
        <Button
          type="button"
          size="sm"
          className="w-fit"
          onClick={() => onTakeLoan(offerId)}
          data-testid={`egg-tower-take-loan-${offerId}`}
        >
          {t('loan.take', { amount: formatCurrency(offer.principal) })}
        </Button>
      ) : null}
      {isActive && onRepayLoan ? (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={state.coins <= 0}
            onClick={() => onRepayLoan(offerId)}
            data-testid={`egg-tower-repay-loan-${offerId}`}
          >
            {t('loan.repay', {
              amount: formatCurrency(Math.min(taken.remaining, state.coins)),
            })}
          </Button>
          {state.coins > 0 && state.coins < taken.remaining ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                onRepayLoan(
                  offerId,
                  Math.min(taken.remaining, state.coins * 0.5),
                )
              }
              data-testid={`egg-tower-repay-half-${offerId}`}
            >
              {t('loan.repayPartial')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </SectionCard>
  );
}

function LoanPanel({
  state,
  onTakeLoan,
  onRepayLoan,
}: PanelProps & {
  onTakeLoan?: (offerId: LoanOfferId) => void;
  onRepayLoan?: (offerId: LoanOfferId, amount?: number) => void;
}) {
  const t = useTranslations('eggTower');
  const totalRemaining = getTotalLoanRemaining(state);
  const hasLoans = state.loans.length > 0;
  const allPaid = hasLoans && totalRemaining <= 0.005;

  return (
    <div className="flex flex-col gap-3 text-xs">
      <p className="text-muted-foreground">{t('loan.description')}</p>
      {hasLoans ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
          data-testid="egg-tower-loan"
        >
          <span className="font-medium">
            {allPaid
              ? t('loan.paidOff')
              : t('loan.total', {
                  remaining: formatCurrency(totalRemaining),
                })}
          </span>
          <Badge variant={allPaid ? 'default' : 'outline'}>
            {state.loans.length} / {LOAN_OFFER_ORDER.length}
          </Badge>
        </div>
      ) : (
        <p className="text-muted-foreground" data-testid="egg-tower-loan-none">
          {t('loan.none')}
        </p>
      )}
      {LOAN_OFFER_ORDER.map((offerId) => (
        <LoanOfferCard
          key={offerId}
          state={state}
          offerId={offerId}
          onTakeLoan={onTakeLoan}
          onRepayLoan={onRepayLoan}
        />
      ))}
    </div>
  );
}

function TowerPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const isMaxed = state.dataCenterLevel >= DATA_CENTER_MAX_LEVEL;
  const isLocked =
    state.loans.some((loan) => loan.remaining > 0.005) ||
    state.loans.length === 0;
  const nextCost = getDataCenterCost(state.dataCenterLevel + 1);
  const bank = state.purchaseBanks['data-center'] ?? 0;

  return (
    <div
      className="border-border flex flex-col gap-2 rounded-lg border p-3 text-xs"
      data-testid="egg-tower-skyscraper"
    >
      {isMaxed ? (
        <Badge variant="secondary" className="w-fit text-xs">
          {t('skyscraper.maxed')}
        </Badge>
      ) : isLocked ? (
        <span className="text-muted-foreground">{t('skyscraper.locked')}</span>
      ) : (
        <>
          <Progress
            value={Math.min(bank, nextCost)}
            max={nextCost}
            aria-label={t('skyscraper.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          />
          <span className="text-muted-foreground">
            {t('skyscraper.saveProgress', {
              cost: formatCurrency(nextCost),
            })}
          </span>
        </>
      )}
    </div>
  );
}

interface FunnelRow {
  key: 'eggsLaid' | 'eggsCollected' | 'eggsCooked' | 'eggsSold';
  value: number;
  tone: string;
}

function FunnelBars({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const rows: FunnelRow[] = [
    { key: 'eggsLaid', value: state.stats.eggsLaid, tone: 'bg-primary' },
    { key: 'eggsCollected', value: state.stats.eggsCollected, tone: 'bg-info' },
    { key: 'eggsCooked', value: state.stats.eggsCooked, tone: 'bg-tertiary' },
    { key: 'eggsSold', value: state.stats.eggsSold, tone: 'bg-success' },
  ];
  const peak = Math.max(1, state.stats.eggsLaid);

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="egg-tower-progress-funnel"
      role="img"
      aria-label={t('progress.funnelLabel')}
    >
      {rows.map((row) => {
        const percent = Math.min(100, (row.value / peak) * 100);
        return (
          <div key={row.key} className="flex items-center gap-2">
            <span className="text-muted-foreground w-16 shrink-0 truncate text-[11px] sm:w-24 sm:text-xs">
              {t(`progress.${row.key}` as const)}
            </span>
            <span className="bg-muted relative h-4 flex-1 overflow-hidden rounded-md">
              <span
                className={`${row.tone} absolute inset-y-0 left-0 rounded-md transition-[width]`}
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">
              {row.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FateBar({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const laid = Math.max(1, state.stats.eggsLaid);
  const soldPercent = Math.min(100, (state.stats.eggsSold / laid) * 100);
  const cookedUnsold = Math.max(
    0,
    Math.min(
      state.stats.eggsCooked - state.stats.eggsSold,
      laid - state.stats.eggsSold,
    ),
  );
  const cookedPercent = Math.min(
    100 - soldPercent,
    (cookedUnsold / laid) * 100,
  );
  const spoiledPercent = Math.min(
    100 - soldPercent - cookedPercent,
    ((state.stats.eggsRotten + state.stats.eggsTrashed) / laid) * 100,
  );
  const freshPercent = Math.max(
    0,
    100 - soldPercent - cookedPercent - spoiledPercent,
  );
  const segments = [
    { key: 'sold', tone: 'bg-success', value: soldPercent },
    { key: 'cooked', tone: 'bg-tertiary', value: cookedPercent },
    { key: 'spoiled', tone: 'bg-error', value: spoiledPercent },
    { key: 'fresh', tone: 'bg-muted-foreground/40', value: freshPercent },
  ];

  return (
    <div
      className="flex flex-col gap-1.5"
      data-testid="egg-tower-progress-fate"
    >
      <span className="text-xs font-medium">{t('progress.fateTitle')}</span>
      <div
        className="bg-muted flex h-3 w-full overflow-hidden rounded-full"
        role="img"
        aria-label={t('progress.fateLabel')}
      >
        {segments.map((segment) => (
          <span
            key={segment.key}
            className={segment.tone}
            style={{ width: `${segment.value}%` }}
          />
        ))}
      </div>
      <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        <span>{t('progress.fateSold', { value: state.stats.eggsSold })}</span>
        <span>
          {t('progress.fateCooked', { value: state.stats.eggsCooked })}
        </span>
        <span>
          {t('progress.fateSpoiled', {
            value: state.stats.eggsRotten + state.stats.eggsTrashed,
          })}
        </span>
      </div>
    </div>
  );
}

function StatTiles({ state }: PanelProps) {
  const t = useTranslations('eggTower');
  const tiles = [
    {
      key: 'customersServed',
      value: state.stats.customersServed,
      tone: 'text-info',
    },
    {
      key: 'eggsRotten',
      value: state.stats.eggsRotten,
      tone: 'text-error',
    },
    {
      key: 'eggsTrashed',
      value: state.stats.eggsTrashed,
      tone: 'text-warning',
    },
    {
      key: 'customersExploded',
      value: state.stats.customersExploded,
      tone: 'text-destructive',
    },
    {
      key: 'eggsShipped',
      value: state.stats.eggsShipped,
      tone: 'text-info',
    },
    {
      key: 'truckTrips',
      value: state.stats.truckTrips,
      tone: 'text-info',
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-2">
      {tiles.map((tile) => (
        <div
          key={tile.key}
          className="border-border flex flex-col gap-0.5 rounded-lg border p-2.5"
          data-testid={`egg-tower-stat-${tile.key}`}
        >
          <span className="text-muted-foreground text-[11px]">
            {t(`progress.${tile.key}` as const)}
          </span>
          <span className={`text-lg font-semibold tabular-nums ${tile.tone}`}>
            {tile.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function ProgressPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-4 text-xs">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.funnelTitle')}</h3>
        <FunnelBars state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.fateTitle')}</h3>
        <FateBar state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('progress.moreStats')}</h3>
        <StatTiles state={state} />
      </section>
    </div>
  );
}

function BuildingsPanel({ state }: PanelProps) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.coops')}</h3>
        <PlotList state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.upgrades')}</h3>
        <UpgradeList state={state} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.tower')}</h3>
        <TowerPanel state={state} />
      </section>
    </div>
  );
}

function VolumeSlider({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: number;
  onChange?: (volume: number) => void;
  testId: string;
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="flex flex-col gap-1.5" data-testid={testId}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">{percent}%</span>
      </div>
      <Slider
        min={0}
        max={100}
        value={[percent]}
        onValueChange={(next) => {
          const raw = Array.isArray(next) ? next[0] : next;
          if (typeof raw === 'number') {
            onChange?.(raw / 100);
          }
        }}
        aria-label={label}
        data-testid={`${testId}-slider`}
      />
    </div>
  );
}

function SoundPanel({
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
}: SoundPanelProps) {
  const t = useTranslations('eggTower');
  return (
    <div
      className="flex flex-col gap-4 text-xs"
      data-testid="egg-tower-sound-panel"
    >
      <p className="text-muted-foreground">{t('game.soundHelp')}</p>
      <VolumeSlider
        label={t('game.musicVolume')}
        value={musicVolume}
        onChange={onMusicVolumeChange}
        testId="egg-tower-music-volume"
      />
      <VolumeSlider
        label={t('game.sfxVolume')}
        value={sfxVolume}
        onChange={onSfxVolumeChange}
        testId="egg-tower-sfx-volume"
      />
    </div>
  );
}

function HelpPanel() {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-2 text-xs">
      <p className="text-muted-foreground">{t('game.controls')}</p>
      <p className="text-muted-foreground">{t('game.mapHint')}</p>
      <p className="text-muted-foreground">{t('game.dayNightHelp')}</p>
      <p className="text-muted-foreground">{t('game.cheatsHelp')}</p>
    </div>
  );
}

export const OVERLAY_PANELS: readonly {
  id: OverlayPanelId;
  icon: IconAliaseKey;
}[] = [
  { id: 'loan', icon: 'sackDollar' },
  { id: 'farm', icon: 'warehouse' },
  { id: 'staff', icon: 'users' },
  { id: 'progress', icon: 'chartLine' },
  { id: 'sound', icon: 'volumeHigh' },
  { id: 'help', icon: 'info' },
];

const PANEL_TITLES: Record<OverlayPanelId, string> = {
  loan: 'loan.title',
  farm: 'buildings.title',
  staff: 'automation.title',
  progress: 'progress.title',
  sound: 'game.soundTitle',
  help: 'game.helpTitle',
};

export function GameInfoPanel({
  state,
  panel,
  onTakeLoan,
  onRepayLoan,
  onFireEmployee,
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
}: GameInfoPanelProps) {
  switch (panel) {
    case 'loan':
      return (
        <LoanPanel
          state={state}
          onTakeLoan={onTakeLoan}
          onRepayLoan={onRepayLoan}
        />
      );
    case 'farm':
      return <BuildingsPanel state={state} />;
    case 'staff':
      return <AutomationList state={state} onFireEmployee={onFireEmployee} />;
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
