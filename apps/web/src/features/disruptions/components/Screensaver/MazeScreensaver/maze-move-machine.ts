/**
 * Explicit mode machine for the maze screensaver camera walk.
 *
 * `idle` picks the next direction; the camera then either rotates in place
 * (`rotating`) or drives to the next cell (`moving`), returning to `idle`.
 */
export type MazeMoveMode = 'idle' | 'rotating' | 'moving';

export type MazeMoveEvent = 'BEGIN_ROTATE' | 'BEGIN_MOVE' | 'FINISH_MOVE';

export function transitionMazeMoveMode(
  mode: MazeMoveMode,
  event: MazeMoveEvent,
): MazeMoveMode {
  switch (event) {
    case 'BEGIN_ROTATE':
      return mode === 'idle' ? 'rotating' : mode;
    case 'BEGIN_MOVE':
      return mode === 'idle' ? 'moving' : mode;
    case 'FINISH_MOVE':
      return mode === 'idle' ? mode : 'idle';
  }
}
