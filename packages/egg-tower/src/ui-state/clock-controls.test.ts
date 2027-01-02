import { type ClockPhaseState, transitionClockPhase } from './clock-controls';

const running: ClockPhaseState = {
  phase: 'running',
  pausedBeforeModal: false,
  pausedBeforeOverlay: false,
};
const paused: ClockPhaseState = {
  phase: 'paused',
  pausedBeforeModal: false,
  pausedBeforeOverlay: false,
};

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
      expect(closed).toEqual({
        phase: resumed,
        pausedBeforeModal: false,
        pausedBeforeOverlay: false,
      });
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

  it.each([
    { initial: running, resumed: 'running' },
    { initial: paused, resumed: 'paused' },
  ] as const)(
    'restores $resumed after closing the purchase-tree overlay',
    ({ initial, resumed }) => {
      const opened = transitionClockPhase(initial, { type: 'OVERLAY_OPENED' });
      expect(opened.phase).toBe('overlay-paused');

      const closed = transitionClockPhase(opened, { type: 'OVERLAY_CLOSED' });
      expect(closed).toEqual({
        phase: resumed,
        pausedBeforeModal: false,
        pausedBeforeOverlay: false,
      });
    },
  );

  it('keeps the overlay pause when the reset modal opens and closes over it', () => {
    const overlay = transitionClockPhase(paused, { type: 'OVERLAY_OPENED' });
    const modal = transitionClockPhase(overlay, { type: 'MODAL_OPENED' });
    expect(modal.phase).toBe('auto-paused');
    expect(transitionClockPhase(modal, { type: 'MODAL_CLOSED' })).toEqual(
      overlay,
    );
  });

  it('restores manual pause after an overlay opened while the modal was up', () => {
    const modal = transitionClockPhase(running, { type: 'MODAL_OPENED' });
    const overlay = transitionClockPhase(modal, { type: 'OVERLAY_OPENED' });
    const closedModal = transitionClockPhase(overlay, { type: 'MODAL_CLOSED' });
    expect(closedModal.phase).toBe('overlay-paused');
    expect(
      transitionClockPhase(closedModal, { type: 'OVERLAY_CLOSED' }),
    ).toEqual(running);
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
