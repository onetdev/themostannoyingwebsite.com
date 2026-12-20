'use client';

import { Badge, Button, Icon, type IconAliaseKey, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  type GameState,
  getAutomationRequirementProgress,
} from '../../game';
import { type PanelProps, SectionCard } from './shared';

const AUTOMATION_ICONS: Record<AutomationId, IconAliaseKey> = {
  autoCollector: 'egg',
  autoCook: 'kitchen',
  marketRunner: 'truck',
  autoTrash: 'trash',
  farmhand: 'basket',
  harvester: 'truck',
};

interface AutomationRowProps {
  state: GameState;
  id: AutomationId;
  onFireEmployee?: (id: AutomationId) => void;
}

export function AutomationRow({
  state,
  id,
  onFireEmployee,
}: AutomationRowProps) {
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

export function AutomationRequirement({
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

export function AutomationList({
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
