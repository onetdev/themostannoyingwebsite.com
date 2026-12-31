import { type ClockPhaseState, transitionClockPhase } from './clock-controls';

const running: ClockPhaseState = { phase: 'running', pausedBeforeModal: false };
const paused: ClockPhaseState = { phase: 'paused', pausedBeforeModal: false };

describe('clock phase machine', () => {
  it.each([
    { initial: running, resumed: 'running' },
    { initial: paused, resumed: 'paused' },
  ] as const)(
    'resumes $resumed after closing the modal',
    ({ initial, resumed }) => {
      const opened = transitionClockPhase(initial, { type: 'MODAL_OPENED' });
      expect(opened.phase).toBe('auto-paused');

      const closed = transitionClockPhase(opened, { type: 'MODAL_CLOSED' });
      expect(closed).toEqual({ phase: resumed, pausedBeforeModal: false });
    },
  );

  it('keeps the original pause intent across repeated modal-open events', () => {
    const opened = transitionClockPhase(paused, { type: 'MODAL_OPENED' });
    const reopened = transitionClockPhase(opened, { type: 'MODAL_OPENED' });
    expect(reopened).toBe(opened);

    expect(transitionClockPhase(reopened, { type: 'MODAL_CLOSED' })).toEqual(
      paused,
    );
  });

  it('ignores manual and stale close events while their state does not apply', () => {
    const opened = transitionClockPhase(running, { type: 'MODAL_OPENED' });
    expect(transitionClockPhase(opened, { type: 'TOGGLE_PAUSE' })).toBe(opened);
    expect(
      transitionClockPhase(opened, { type: 'SET_PAUSED', paused: false }),
    ).toBe(opened);
    expect(transitionClockPhase(paused, { type: 'MODAL_CLOSED' })).toBe(paused);
  });
});
