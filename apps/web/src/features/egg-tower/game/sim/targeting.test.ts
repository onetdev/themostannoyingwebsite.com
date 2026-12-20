import { createInitialState } from './create-state';
import { setWorkerTarget } from './targeting';

describe('setWorkerTarget', () => {
  it('ignores non-finite targets', () => {
    const state = createInitialState();
    expect(setWorkerTarget(state, { x: Number.NaN, z: 1 })).toBe(state);
    expect(setWorkerTarget(state, { x: 1, z: Number.POSITIVE_INFINITY })).toBe(
      state,
    );
  });

  it('stores a clamped target and at least one waypoint', () => {
    const state = createInitialState();
    const next = setWorkerTarget(state, { x: 0.5, z: 0.5 });
    expect(next).not.toBe(state);
    expect(next.worker.target).not.toBeNull();
    expect(next.worker.path.length).toBeGreaterThan(0);
    const last = next.worker.path[next.worker.path.length - 1];
    expect(last).toEqual(next.worker.target);
  });
});
