'use client';

import { Badge, Button, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import type { GameState } from '#/game';
import { getAutomationRequirementProgress } from '#/game/derived-stats';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
} from '#/game/progression';
import { useTranslations } from '#/i18n/use-translations';
import {
  BankedPadRefund,
  BuyStationButton,
  type PanelProps,
  SectionCard,
} from './shared';

const AUTOMATION_ICONS: Record<AutomationId, IconAliaseKey> = {
  autoCollector: 'egg',
  autoCook: 'kitchen',
  marketRunner: 'truck',
  autoTrash: 'trash',
  feeder: 'basket',
  cat: 'heart',
  milkHand: 'basket',
  shopkeeper: 'store',
  harvester: 'truck',
};

const BARN_GATED_AUTOMATION: readonly AutomationId[] = [
  'autoCollector',
  'autoCook',
  'shopkeeper',
];

/** Roles that need the cattle area (their hire pad is hidden until built). */
const CATTLE_GATED_AUTOMATION: readonly AutomationId[] = ['milkHand'];

/** The cat is decorative: no job, no wage, no full-crew contribution. */
const DECORATIVE_AUTOMATION: readonly AutomationId[] = ['cat'];

interface AutomationRowProps {
  state: GameState;
  id: AutomationId;
  onFireEmployee?: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}

export function AutomationRow({
  state,
  id,
  onFireEmployee,
  onRefundPad,
  onBuyStation,
}: AutomationRowProps) {
  const t = useTranslations();
  const hired = state.automation[id];
  const definition = AUTOMATION_DEFINITIONS[id];
  const requirement = getAutomationRequirementProgress(state.stats, id);
  const stationId = `automation-${id}`;
  const bank = state.purchaseBanks[stationId] ?? 0;
  const label = t(`automation.${id}.label` as const);
  const requirementLabel = definition.requirement
    ? t('automation.requirement', {
        current: requirement.current,
        target: requirement.target,
        stat: t(`progress.${definition.requirement.stat}` as const),
      })
    : null;
  const isDecorative = DECORATIVE_AUTOMATION.includes(id);
  const needsBarn =
    BARN_GATED_AUTOMATION.includes(id) && state.purchases.barn < 1;
  const needsCattle =
    CATTLE_GATED_AUTOMATION.includes(id) && state.purchases['cattle-area'] < 1;
  const canHire = requirement.met && !needsBarn && !needsCattle;
  const statusLabel = hired
    ? t('automation.active')
    : canHire
      ? t('automation.hireCost', {
          cost: formatCurrency(definition.cost),
        })
      : t('automation.locked');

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
        <Badge variant={hired ? 'default' : 'outline'}>{statusLabel}</Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {t(`automation.${id}.description` as const)}
      </p>
      {isDecorative ? (
        <p
          className="text-muted-foreground text-xs"
          data-testid={`egg-tower-automation-${id}-decorative`}
        >
          {t('automation.decorative')}
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">
          {t('automation.wage', {
            wage: formatCurrency(definition.wagePerMinute),
          })}
        </p>
      )}
      {needsBarn ? (
        <p
          className="text-muted-foreground text-xs"
          data-testid={`egg-tower-automation-${id}-barn-lock`}
        >
          {t('automation.requiresBarn')}
        </p>
      ) : null}
      {needsCattle ? (
        <p
          className="text-muted-foreground text-xs"
          data-testid={`egg-tower-automation-${id}-cattle-lock`}
        >
          {t('automation.requiresCattle')}
        </p>
      ) : null}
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
        <>
          {isDecorative ? (
            <AutomationCost bank={bank} cost={definition.cost} />
          ) : (
            <AutomationRequirement
              bank={bank}
              cost={definition.cost}
              requirement={requirement}
              requirementLabel={requirementLabel}
            />
          )}
          {canHire ? (
            <BuyStationButton
              state={state}
              stationId={stationId}
              onBuyStation={onBuyStation}
            />
          ) : null}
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

export function AutomationRequirement({
  bank,
  cost,
  requirement,
  requirementLabel,
}: {
  bank: number;
  cost: number;
  requirement: { current: number; target: number; met: boolean };
  requirementLabel: string | null;
}) {
  const t = useTranslations();
  return (
    <>
      <Progress
        value={Math.min(requirement.current, requirement.target)}
        max={requirement.target}
        aria-label={requirementLabel ?? undefined}
      />
      {requirementLabel ? (
        <span className="text-muted-foreground text-xs">
          {requirementLabel}
        </span>
      ) : null}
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

function AutomationCost({ bank, cost }: { bank: number; cost: number }) {
  const t = useTranslations();
  return (
    <>
      <Progress
        value={Math.min(bank, cost)}
        max={cost}
        aria-label={t('automation.hireCost', {
          cost: formatCurrency(cost),
        })}
      />
      <span className="text-muted-foreground text-xs">
        {t('automation.hireCost', { cost: formatCurrency(cost) })}
      </span>
    </>
  );
}

export function AutomationList({
  state,
  onFireEmployee,
  onRefundPad,
  onBuyStation,
}: PanelProps & {
  onFireEmployee?: (id: AutomationId) => void;
  onRefundPad?: (stationId: string) => void;
  onBuyStation?: (stationId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {AUTOMATION_ORDER.filter((id) => id !== 'cat').map((id) => (
        <AutomationRow
          key={id}
          state={state}
          id={id}
          onFireEmployee={onFireEmployee}
          onRefundPad={onRefundPad}
          onBuyStation={onBuyStation}
        />
      ))}
    </div>
  );
}
