import { selectIsPaused, useClockControls } from './clock-controls';

describe('clock controls store', () => {
  beforeEach(() => {
    useClockControls.setState({
      phase: 'running',
      pausedBeforeModal: false,
      pausedBeforeOverlay: false,
      speed: 1,
    });
  });

  it('toggles pause and cycles speed 1 -> 2 -> 3 -> 1', () => {
    const store = useClockControls.getState();
    expect(selectIsPaused(store)).toBe(false);
    store.togglePaused();
    expect(selectIsPaused(useClockControls.getState())).toBe(true);

    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(2);
    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(3);
    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(1);
  });

  it('keeps a speed change made while the modal is open', () => {
    useClockControls.getState().setSpeed(3);
    useClockControls.getState().setModalPaused(true);
    expect(useClockControls.getState().phase).toBe('auto-paused');

    useClockControls.getState().setSpeed(2);
    useClockControls.getState().setModalPaused(false);
    expect(useClockControls.getState().phase).toBe('running');
    expect(useClockControls.getState().speed).toBe(2);
  });

  it('restores manual pause after the modal closes', () => {
    useClockControls.getState().setPaused(true);
    useClockControls.getState().setModalPaused(true);
    useClockControls.getState().setModalPaused(false);

    expect(useClockControls.getState().phase).toBe('paused');
  });

  it('ignores manual pause changes while a modal owns the pause', () => {
    useClockControls.getState().setModalPaused(true);
    useClockControls.getState().togglePaused();
    useClockControls.getState().setPaused(false);
    expect(useClockControls.getState().phase).toBe('auto-paused');
    expect(selectIsPaused(useClockControls.getState())).toBe(true);
  });

  it('pauses for the purchase-tree overlay and restores the prior intent', () => {
    useClockControls.getState().setOverlayPaused(true);
    expect(useClockControls.getState().phase).toBe('overlay-paused');
    expect(selectIsPaused(useClockControls.getState())).toBe(true);

    useClockControls.getState().setOverlayPaused(false);
    expect(useClockControls.getState().phase).toBe('running');

    useClockControls.getState().setPaused(true);
    useClockControls.getState().setOverlayPaused(true);
    useClockControls.getState().setOverlayPaused(false);
    expect(useClockControls.getState().phase).toBe('paused');
  });

  it('moves between running and paused via explicit pause commands', () => {
    useClockControls.getState().setPaused(true);
    expect(useClockControls.getState().phase).toBe('paused');
    useClockControls.getState().setPaused(false);
    expect(useClockControls.getState().phase).toBe('running');
  });
});
