'use client';

import { Badge, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  areAllLoansPaidOff,
  COLD_CELLAR_COST,
  COW_PRICE,
  DATA_CENTER_MAX_LEVEL,
  DOG_HOUSE_COST,
  DUCK_COST,
  FISH_COST,
  getDairyCost,
  getDataCenterCost,
  getStorageTierCost,
  getTrashCapacity,
  LAMP_POSTS,
  LAMP_PRICE,
  MARKETING_COST,
  MARKETING_DURATION,
  MAX_COWS,
  PIER_COST,
  WELL_COST,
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
export const COW_STATION_ID = 'cow';
export const CATTLE_AREA_STATION_ID = 'cattle-area';
export const WELL_STATION_ID = 'well-irrigation';
export const DOG_HOUSE_STATION_ID = 'dog-house';
export const PIER_STATION_ID = 'pier';
export const DUCK_STATION_ID = 'duck';
export const FISH_STATION_ID = 'fish';
export const COLD_CELLAR_STATION_ID = 'cold-cellar';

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
          {t('buildings.cattleArea')}
        </span>
        <Badge variant="outline">
          {t('buildings.cows', { count: dairy.cows, max: MAX_COWS })}
        </Badge>
      </div>
      <span className="text-muted-foreground text-xs">
        {isBuilt
          ? t('buildings.cattleBuilt', { level: dairy.level })
          : t('buildings.cattleNotBuilt')}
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
          <MilkStorageTiers state={state} onRefundPad={onRefundPad} />
          <BankedPadRefund
            stationId={CATTLE_AREA_STATION_ID}
            bank={dairyBank}
            onRefundPad={onRefundPad}
          />
        </>
      ) : (
        <>
          <span className="text-muted-foreground text-xs">
            {t('buildings.cowsRequireCattle')}
          </span>
          <span className="text-muted-foreground text-xs">
            {t('buildings.cattlePad', {
              cost: formatCurrency(dairyCost),
            })}
          </span>
          <BankedPadRefund
            stationId={CATTLE_AREA_STATION_ID}
            bank={dairyBank}
            onRefundPad={onRefundPad}
          />
        </>
      )}
    </SectionCard>
  );
}

/** Two one-time storage tiers per specialty building. */
function StorageTierRows({
  kind,
  tiers,
  onRefundPad,
  state,
}: {
  kind: 'egg-storage' | 'bread-storage' | 'milk-storage';
  tiers: readonly [boolean, boolean];
  onRefundPad?: (stationId: string) => void;
  state: PanelProps['state'];
}) {
  const t = useTranslations('eggTower');

  return (
    <div className="flex flex-col gap-1" data-testid={`egg-tower-${kind}`}>
      <span className="text-muted-foreground text-xs">
        {t(`buildings.storage.${kind}` as never)}
      </span>
      {([1, 2] as const).map((tier) => (
        <TierRow
          key={tier}
          kind={kind}
          tier={tier}
          owned={tiers[tier - 1] ?? false}
          bank={state.purchaseBanks[`${kind}-${tier}`] ?? 0}
          onRefundPad={onRefundPad}
        />
      ))}
    </div>
  );
}

function TierRow({
  kind,
  tier,
  owned,
  bank,
  onRefundPad,
}: {
  kind: 'egg-storage' | 'bread-storage' | 'milk-storage';
  tier: 1 | 2;
  owned: boolean;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations('eggTower');
  const cost = getStorageTierCost(tier);
  const stationId = `${kind}-${tier}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs">
        {t('buildings.storageTier', { number: tier })}
      </span>
      {owned ? (
        <Badge variant="default" className="text-xs">
          {t('buildings.storageOwned')}
        </Badge>
      ) : (
        <span className="text-muted-foreground text-xs">
          {t('buildings.storagePad', { cost: formatCurrency(cost) })}
        </span>
      )}
      {owned ? null : (
        <BankedPadRefund
          stationId={stationId}
          bank={bank}
          onRefundPad={onRefundPad}
        />
      )}
    </div>
  );
}

function EggStorageTiers({ state, onRefundPad }: RefundablePanelProps) {
  return (
    <StorageTierRows
      kind="egg-storage"
      state={state}
      tiers={[state.buildings.eggStorage1, state.buildings.eggStorage2]}
      onRefundPad={onRefundPad}
    />
  );
}

function BreadStorageTiers({ state, onRefundPad }: RefundablePanelProps) {
  if (!state.buildings.bakery) {
    return null;
  }
  return (
    <StorageTierRows
      kind="bread-storage"
      state={state}
      tiers={[state.buildings.breadStorage1, state.buildings.breadStorage2]}
      onRefundPad={onRefundPad}
    />
  );
}

function MilkStorageTiers({ state, onRefundPad }: RefundablePanelProps) {
  return (
    <StorageTierRows
      kind="milk-storage"
      state={state}
      tiers={[state.buildings.milkStorage1, state.buildings.milkStorage2]}
      onRefundPad={onRefundPad}
    />
  );
}

/** One-time buildings (well, dog house, pier) and the trash can capacity. */
export function OneTimePanel({ state, onRefundPad }: RefundablePanelProps) {
  const t = useTranslations('eggTower');
  const buildings = state.buildings;
  const trashLevel = buildings.trash.level;
  const trashCapacity = getTrashCapacity(trashLevel);

  return (
    <div className="flex flex-col gap-3">
      {buildings.barnBuilt || buildings.coldCellar ? (
        <OneTimeRow
          testId="egg-tower-cold-cellar"
          label={t('buildings.coldCellar')}
          icon="warehouse"
          owned={buildings.coldCellar}
          cost={COLD_CELLAR_COST}
          stationId={COLD_CELLAR_STATION_ID}
          description={t('buildings.coldCellarDescription')}
          padLabel={t('buildings.coldCellarPad', {
            cost: formatCurrency(COLD_CELLAR_COST),
          })}
          bank={state.purchaseBanks[COLD_CELLAR_STATION_ID] ?? 0}
          onRefundPad={onRefundPad}
        />
      ) : null}
      <OneTimeRow
        testId="egg-tower-well"
        label={t('buildings.well')}
        icon="flask"
        owned={buildings.wellBuilt}
        cost={WELL_COST}
        stationId={WELL_STATION_ID}
        description={t('buildings.wellDescription')}
        padLabel={t('buildings.wellPad', { cost: formatCurrency(WELL_COST) })}
        bank={state.purchaseBanks[WELL_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
      />
      <OneTimeRow
        testId="egg-tower-dog-house"
        label={t('buildings.dogHouse')}
        icon="heart"
        owned={buildings.dogHouseBuilt}
        cost={DOG_HOUSE_COST}
        stationId={DOG_HOUSE_STATION_ID}
        description={t('buildings.dogHouseDescription')}
        padLabel={t('buildings.dogHousePad', {
          cost: formatCurrency(DOG_HOUSE_COST),
        })}
        bank={state.purchaseBanks[DOG_HOUSE_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
      />
      <OneTimeRow
        testId="egg-tower-pier"
        label={t('buildings.pier')}
        icon="mapMarker"
        owned={buildings.pierBuilt}
        cost={PIER_COST}
        stationId={PIER_STATION_ID}
        description={t('buildings.pierDescription')}
        padLabel={t('buildings.pierPad', {
          cost: formatCurrency(PIER_COST),
        })}
        bank={state.purchaseBanks[PIER_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
      />
      <OneTimeRow
        testId="egg-tower-duck"
        label={t('buildings.duck')}
        icon="heart"
        owned={buildings.pondDuck}
        cost={DUCK_COST}
        stationId={DUCK_STATION_ID}
        description={t('buildings.duckDescription')}
        padLabel={t('buildings.duckPad', {
          cost: formatCurrency(DUCK_COST),
        })}
        bank={state.purchaseBanks[DUCK_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
      />
      <OneTimeRow
        testId="egg-tower-fish"
        label={t('buildings.fish')}
        icon="heart"
        owned={buildings.pondFish}
        cost={FISH_COST}
        stationId={FISH_STATION_ID}
        description={t('buildings.fishDescription')}
        padLabel={t('buildings.fishPad', {
          cost: formatCurrency(FISH_COST),
        })}
        bank={state.purchaseBanks[FISH_STATION_ID] ?? 0}
        onRefundPad={onRefundPad}
      />
      <SectionCard testId="egg-tower-trash-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Icon
              icon="trash"
              aria-hidden
              className="text-muted-foreground size-3.5 shrink-0"
            />
            {t('buildings.trash')}
          </span>
          <Badge variant="outline">
            {t('buildings.trashLevel', { level: trashLevel })}
          </Badge>
        </div>
        <span className="text-muted-foreground text-xs">
          {t('buildings.trashUnits', {
            units: Math.floor(buildings.trash.units),
            capacity: trashCapacity,
          })}
        </span>
        <Progress
          value={Math.min(buildings.trash.units, trashCapacity)}
          max={trashCapacity}
          aria-label={t('buildings.trashUnits', {
            units: Math.floor(buildings.trash.units),
            capacity: trashCapacity,
          })}
        />
        <span className="text-muted-foreground text-xs">
          {t('buildings.trashDescription')}
        </span>
      </SectionCard>
    </div>
  );
}

function OneTimeRow({
  testId,
  label,
  icon,
  owned,
  cost,
  stationId,
  description,
  padLabel,
  bank,
  onRefundPad,
}: {
  testId: string;
  label: string;
  icon: IconAliaseKey;
  owned: boolean;
  cost: number;
  stationId: string;
  description: string;
  padLabel: string;
  bank: number;
  onRefundPad?: (stationId: string) => void;
}) {
  const t = useTranslations('eggTower');

  return (
    <SectionCard testId={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon
            icon={icon}
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          {label}
        </span>
        <Badge variant={owned ? 'default' : 'outline'}>
          {owned ? t('buildings.owned') : formatCurrency(cost)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">{description}</p>
      {owned ? null : (
        <>
          <Progress
            value={Math.min(bank, cost)}
            max={cost}
            aria-label={padLabel}
          />
          <span className="text-muted-foreground text-xs">{padLabel}</span>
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
        {state.buildings.chickenArea ? (
          <EggStorageTiers state={state} onRefundPad={onRefundPad} />
        ) : null}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.cattleArea')}</h3>
        <CowsPanel state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('buildings.bakery')}</h3>
        <BreadStorageTiers state={state} onRefundPad={onRefundPad} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t('buildings.oneTimeBuildings')}
        </h3>
        <OneTimePanel state={state} onRefundPad={onRefundPad} />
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
