import {
  createGamePreloadTracker,
  type GamePreloadStageTotals,
  updateGamePreloadTracker,
} from './game-preload-progress';

const totals: GamePreloadStageTotals = { sfx: 4, music: 2, models: 3 };

describe('game preload progress', () => {
  it('combines concurrent stages without changing label counts into aggregate counts', () => {
    let tracker = createGamePreloadTracker(totals);

    tracker = updateGamePreloadTracker(tracker, { stage: 'models', done: 3 });
    expect(tracker.progress).toEqual({
      stage: 'models',
      done: 3,
      total: 9,
      stageDone: 3,
      stageTotal: 3,
    });

    tracker = updateGamePreloadTracker(tracker, { stage: 'sfx', done: 2 });
    tracker = updateGamePreloadTracker(tracker, { stage: 'music', done: 1 });
    expect(tracker.progress.done).toBe(6);

    tracker = updateGamePreloadTracker(tracker, { stage: 'sfx', done: 4 });
    tracker = updateGamePreloadTracker(tracker, { stage: 'music', done: 2 });
    expect(tracker.progress).toMatchObject({ done: 9, total: 9 });
  });

  it('ignores stale and overshooting producer callbacks', () => {
    let tracker = createGamePreloadTracker(totals);
    tracker = updateGamePreloadTracker(tracker, { stage: 'sfx', done: 3 });
    tracker = updateGamePreloadTracker(tracker, { stage: 'sfx', done: 1 });
    expect(tracker.progress).toMatchObject({ done: 3, stageDone: 3 });

    tracker = updateGamePreloadTracker(tracker, { stage: 'sfx', done: 99 });
    expect(tracker.progress).toMatchObject({
      done: 4,
      total: 9,
      stageDone: 4,
      stageTotal: 4,
    });
  });
});
