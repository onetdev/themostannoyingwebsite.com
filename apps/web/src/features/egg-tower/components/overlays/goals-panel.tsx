'use client';

import { Badge, Button, Icon, Progress } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { useTranslations } from 'next-intl';
import { getGoalAt, getGoalStatus } from '../../game';
import { type PanelProps, SectionCard } from './shared';

function UpcomingGoals({ index }: { index: number }) {
  const t = useTranslations('eggTower');
  return (
    <ul
      className="text-muted-foreground flex flex-col gap-1.5"
      data-testid="egg-tower-goal-upcoming"
    >
      {[1, 2].map((offset) => {
        const goal = getGoalAt(index + offset);
        if (!goal) {
          return null;
        }
        return (
          <li key={goal.id} className="flex items-center justify-between gap-2">
            <span className="truncate">
              {t(`goals.items.${goal.id}.title` as const)}
            </span>
            <Badge variant="outline">
              {t('goals.reward', {
                amount: formatCurrency(goal.reward),
              })}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}

export function GoalsPanel({
  state,
  onClaimGoal,
}: PanelProps & { onClaimGoal?: () => void }) {
  const t = useTranslations('eggTower');
  const status = getGoalStatus(state);
  const showFrozenNotice = status.isFrozen && !status.isAllDone;
  const showClaim = !status.isAllDone && onClaimGoal !== undefined;
  const claimDisabled = !status.isClaimable || onClaimGoal === undefined;
  const progressLabel = t('goals.progress', {
    current: status.current,
    target: status.target,
  });

  return (
    <div
      className="flex flex-col gap-3 text-xs"
      data-testid="egg-tower-goals-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className="text-muted-foreground"
          data-testid="egg-tower-goals-count"
        >
          {t('goals.claimedCount', {
            claimed: status.claimed,
            total: status.total,
          })}
        </p>
        <Badge variant={status.isClaimable ? 'default' : 'outline'}>
          {t('goals.rewardBadge', {
            amount: formatCurrency(status.reward),
          })}
        </Badge>
      </div>

      {showFrozenNotice ? (
        <p
          className="text-destructive"
          data-testid="egg-tower-goals-frozen"
          role="status"
        >
          {t('goals.frozenByCheats')}
        </p>
      ) : null}

      {status.isAllDone ? (
        <SectionCard testId="egg-tower-goal-all-done">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Icon icon="trophy" aria-hidden className="size-4" />
            {t('goals.allDone')}
          </span>
        </SectionCard>
      ) : (
        <SectionCard testId={`egg-tower-goal-${status.goal.id}`}>
          <span className="flex items-start justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <Icon icon="trophy" aria-hidden className="size-4 shrink-0" />
              <span className="break-words">
                {t(`goals.items.${status.goal.id}.title` as const)}
              </span>
            </span>
            <Badge variant="secondary">
              {t('goals.reward', {
                amount: formatCurrency(status.reward),
              })}
            </Badge>
          </span>
          <p className="text-muted-foreground">
            {t(`goals.items.${status.goal.id}.description` as const)}
          </p>
          <Progress
            value={status.current}
            max={status.target}
            aria-label={progressLabel}
            data-testid="egg-tower-goal-progress"
          />
          <span
            className="text-muted-foreground tabular-nums"
            data-testid="egg-tower-goal-progress-label"
          >
            {progressLabel}
          </span>
          {showClaim ? (
            <Button
              type="button"
              size="sm"
              className="w-fit"
              disabled={claimDisabled}
              onClick={onClaimGoal}
              data-testid="egg-tower-goal-claim"
            >
              {t('goals.claim', {
                amount: formatCurrency(status.reward),
              })}
            </Button>
          ) : null}
        </SectionCard>
      )}

      {!status.isAllDone ? (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">{t('goals.upcoming')}</h3>
          <UpcomingGoals index={status.index} />
        </section>
      ) : null}
    </div>
  );
}
