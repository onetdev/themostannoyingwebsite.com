'use client';

import { Badge, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  areAllLoansPaidOff,
  COW_PRICE,
  DATA_CENTER_MAX_LEVEL,
  getDairyCost,
  getDataCenterCost,
  LAMP_POSTS,
  LAMP_PRICE,
  MARKETING_COST,
  MARKETING_DURATION,
  MAX_COWS,
} from '../../game';
import { BankedPadRefund, type PanelProps, SectionCard } from './shared';
import {
  PlotList,
  type RefundablePanelProps,
  UpgradeList,
} from './upgrade-list';

export const MARKETING_STATION_ID = 'marketing';
export const LAMP_STATION_IDS = LAMP_POSTS.map(
  (_post, index) => `lamp-${index}`,
);
export const COW_STATION_ID = 'dairy-cow';

const MARKETING_BANK_IDS = [MARKETING_STATION_ID, 'upgrade-marketing'];

function resolveBankedStationId(
  banks: Record<string, number>,
  candidates: readonly string[],
): string {
  return (
    candidates.find((id) => (banks[id] ?? 0) > 0) ??
    candidates[0] ??
    MARKETING_STATION_ID
  );
}

export function TowerPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const isMaxed = state.dataCenterLevel >= DATA_CENTER_MAX_LEVEL;
  const isLocked = !areAllLoansPaidOff(state);
  const nextCost = getDataCenterCost(state.dataCenterLevel + 1);
  const stationId = 'data-center';
  const bank = state.purchaseBanks[stationId] ?? 0;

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
          <BankedPadRefund
            stationId={stationId}
            bank={bank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </div>
  );
}

export function MarketingPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const stationId = resolveBankedStationId(
    state.purchaseBanks,
    MARKETING_BANK_IDS,
  );
  const bank = state.purchaseBanks[stationId] ?? 0;
  const isActive = state.marketingRemaining > 0;
  const secondsLeft = Math.ceil(state.marketingRemaining);

  return (
    <SectionCard testId="egg-tower-marketing-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="tags"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.marketing')}
        </span>
        <Badge variant={isActive ? 'default' : 'outline'}>
          {isActive
            ? t('buildings.marketingActive', { seconds: secondsLeft })
            : formatCurrency(MARKETING_COST)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {t('buildings.marketingDescription')}
      </p>
      {isActive ? (
        <Progress
          value={secondsLeft}
          max={MARKETING_DURATION}
          aria-label={t('buildings.marketingActive', { seconds: secondsLeft })}
        />
      ) : (
        <>
          <span className="text-muted-foreground text-xs">
            {t('buildings.marketingIdle')}
          </span>
          <Progress
            value={Math.min(bank, MARKETING_COST)}
            max={MARKETING_COST}
            aria-label={t('buildings.marketingPad', {
              cost: formatCurrency(MARKETING_COST),
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('buildings.marketingPad', {
              cost: formatCurrency(MARKETING_COST),
            })}
          </span>
          <BankedPadRefund
            stationId={stationId}
            bank={bank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}

function LampRow({
  index,
  owned,
  bank,
  onRefundPad,
}: {
  index: number;
  owned: boolean;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations('eggTower');
  const stationId = LAMP_STATION_IDS[index] ?? `lamp-${index}`;

  return (
    <SectionCard testId={`egg-tower-lamp-${index}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="sun"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.lampNumber', { number: index + 1 })}
        </span>
        <Badge variant={owned ? 'default' : 'outline'}>
          {owned ? t('buildings.lampOwned') : t('buildings.lampPurchasable')}
        </Badge>
      </div>
      {owned ? null : (
        <>
          <Progress
            value={Math.min(bank, LAMP_PRICE)}
            max={LAMP_PRICE}
            aria-label={t('buildings.lampPad', {
              cost: formatCurrency(LAMP_PRICE),
            })}
          />
          <span className="text-muted-foreground text-xs">
            {t('buildings.lampPad', {
              cost: formatCurrency(LAMP_PRICE),
            })}
          </span>
          <BankedPadRefund
            stationId={stationId}
            bank={bank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}

export function LampsPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const lampCount = Math.max(LAMP_POSTS.length, state.lamps.length);
  const ownedCount = state.lamps.filter(Boolean).length;
  const indexes = Array.from({ length: lampCount }, (_value, index) => index);

  return (
    <div className="flex flex-col gap-2">
      <span
        className="text-muted-foreground text-xs"
        data-testid="egg-tower-lamps-count"
      >
        {t('buildings.lampsCount', {
          owned: ownedCount,
          total: lampCount,
        })}
      </span>
      <div className="flex flex-col gap-3">
        {indexes.map((index) => (
          <LampRow
            key={index}
            index={index}
            owned={state.lamps[index] === true}
            bank={state.purchaseBanks[`lamp-${index}`] ?? 0}
            onRefundPad={onRefundPad}
          />
        ))}
      </div>
    </div>
  );
}

export function CowsPanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const dairy = state.buildings.dairy;
  const isBuilt = dairy.built;
  const isFull = dairy.cows >= MAX_COWS;
  const dairyCost = getDairyCost(isBuilt ? dairy.level : 0);
  const bank = state.purchaseBanks[COW_STATION_ID] ?? 0;
  const dairyBank = state.buildings.dairy.bank;

  return (
    <SectionCard testId="egg-tower-cows-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon="heart"
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {t('buildings.dairy')}
        </span>
        <Badge variant="outline">
          {t('buildings.cows', { count: dairy.cows, max: MAX_COWS })}
        </Badge>
      </div>
      <span className="text-muted-foreground text-xs">
        {isBuilt
          ? t('buildings.dairyBuilt', { level: dairy.level })
          : t('buildings.dairyNotBuilt')}
      </span>
      {isBuilt ? (
        <>
          {isFull ? (
            <Badge variant="secondary" className="w-fit text-xs">
              {t('buildings.cowsMaxed')}
            </Badge>
          ) : (
            <>
              <Progress
                value={Math.min(bank, COW_PRICE)}
                max={COW_PRICE}
                aria-label={t('buildings.cowPad', {
                  cost: formatCurrency(COW_PRICE),
                })}
              />
              <span className="text-muted-foreground text-xs">
                {t('buildings.cowPad', {
                  cost: formatCurrency(COW_PRICE),
                })}
              </span>
              <BankedPadRefund
                stationId={COW_STATION_ID}
                bank={bank}
                onRefundPad={onRefundPad}
              />
            </>
          )}
          <BankedPadRefund
            stationId="dairy"
            bank={dairyBank}
            onRefundPad={onRefundPad}
          />
        </>
      ) : (
        <>
          <span className="text-muted-foreground text-xs">
            {t('buildings.cowsRequireDairy')}
          </span>
          <span className="text-muted-foreground text-xs">
            {t('buildings.dairyPad', {
              cost: formatCurrency(dairyCost),
            })}
          </span>
          <BankedPadRefund
            stationId="dairy"
            bank={dairyBank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}

export function BuildingsPanel({
  state,
  onRefundPad,
}: PanelProps & { onRefundPad?: (stationId: string) => void }) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.coops')}</h3>
        <PlotList state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.marketing')}</h3>
        <MarketingPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.lamps')}</h3>
        <LampsPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.dairy')}</h3>
        <CowsPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.upgrades')}</h3>
        <UpgradeList state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.tower')}</h3>
        <TowerPanel state={state} onRefundPad={onRefundPad} />
      </section>
    </div>
  );
}
