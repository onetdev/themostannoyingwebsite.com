import {
  type MazeMoveEvent,
  type MazeMoveMode,
  transitionMazeMoveMode,
} from './maze-move-machine';

const modes: MazeMoveMode[] = ['idle', 'rotating', 'moving'];
const events: MazeMoveEvent[] = ['BEGIN_ROTATE', 'BEGIN_MOVE', 'FINISH_MOVE'];

describe('maze move mode machine', () => {
  it('starts a rotation or move only from idle', () => {
    expect(transitionMazeMoveMode('idle', 'BEGIN_ROTATE')).toBe('rotating');
    expect(transitionMazeMoveMode('idle', 'BEGIN_MOVE')).toBe('moving');
    expect(transitionMazeMoveMode('rotating', 'BEGIN_ROTATE')).toBe('rotating');
    expect(transitionMazeMoveMode('moving', 'BEGIN_ROTATE')).toBe('moving');
    expect(transitionMazeMoveMode('rotating', 'BEGIN_MOVE')).toBe('rotating');
    expect(transitionMazeMoveMode('moving', 'BEGIN_MOVE')).toBe('moving');
  });

  it('finishes back to idle from either active mode', () => {
    expect(transitionMazeMoveMode('rotating', 'FINISH_MOVE')).toBe('idle');
    expect(transitionMazeMoveMode('moving', 'FINISH_MOVE')).toBe('idle');
    expect(transitionMazeMoveMode('idle', 'FINISH_MOVE')).toBe('idle');
  });

  it('accepts every event from every mode', () => {
    for (const mode of modes) {
      for (const event of events) {
        expect(() => transitionMazeMoveMode(mode, event)).not.toThrow();
      }
    }
  });
});
