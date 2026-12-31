export type GamePreloadStage = 'sfx' | 'music' | 'models';

export interface GamePreloadStageProgress {
  done: number;
  total: number;
}

export interface GamePreloadProgress {
  stage: GamePreloadStage;
  /** Completed work across every stage. */
  done: number;
  /** Total work across every stage. */
  total: number;
  /** Stage-local values for the active loading label. */
  stageDone: number;
  stageTotal: number;
}

export type GamePreloadStageTotals = Record<GamePreloadStage, number>;

export interface GamePreloadTracker {
  stages: Record<GamePreloadStage, GamePreloadStageProgress>;
  progress: GamePreloadProgress;
}

function summarizeProgress(
  stages: Record<GamePreloadStage, GamePreloadStageProgress>,
  stage: GamePreloadStage,
): GamePreloadProgress {
  const values = Object.values(stages);
  return {
    stage,
    done: values.reduce((sum, current) => sum + current.done, 0),
    total: values.reduce((sum, current) => sum + current.total, 0),
    stageDone: stages[stage].done,
    stageTotal: stages[stage].total,
  };
}

/**
 * Creates fixed stage budgets up front so a producer starting later cannot
 * change the meaning of progress already displayed by another producer.
 */
export function createGamePreloadTracker(
  totals: GamePreloadStageTotals,
): GamePreloadTracker {
  const stages = {
    sfx: { done: 0, total: Math.max(0, totals.sfx) },
    music: { done: 0, total: Math.max(0, totals.music) },
    models: { done: 0, total: Math.max(0, totals.models) },
  };
  return { stages, progress: summarizeProgress(stages, 'sfx') };
}

/**
 * Applies one producer's stage-local completion count. Stale or overshooting
 * callbacks cannot move a stage backwards or beyond its known workload.
 */
export function updateGamePreloadTracker(
  tracker: GamePreloadTracker,
  update: { stage: GamePreloadStage; done: number },
): GamePreloadTracker {
  const previous = tracker.stages[update.stage];
  const done = Math.min(
    previous.total,
    Math.max(previous.done, update.done, 0),
  );
  if (done === previous.done) {
    return {
      ...tracker,
      progress: summarizeProgress(tracker.stages, update.stage),
    };
  }
  const stages = {
    ...tracker.stages,
    [update.stage]: { ...previous, done },
  };
  return { stages, progress: summarizeProgress(stages, update.stage) };
}
