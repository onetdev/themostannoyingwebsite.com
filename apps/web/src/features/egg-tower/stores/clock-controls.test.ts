import { useClockControls } from './clock-controls';

describe('clock controls store', () => {
  beforeEach(() => {
    useClockControls.setState({
      isPaused: false,
      speed: 1,
      isAutoPaused: false,
      isOverlayOpen: false,
      speedBeforeAutoPause: 1,
    });
  });

  it('toggles pause and cycles speed 1 -> 2 -> 3 -> 1', () => {
    const store = useClockControls.getState();
    expect(store.isPausedNow()).toBe(false);
    store.togglePaused();
    expect(useClockControls.getState().isPausedNow()).toBe(true);

    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(2);
    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(3);
    useClockControls.getState().cycleSpeed();
    expect(useClockControls.getState().speed).toBe(1);
  });

  it('auto-pauses on overlay open and restores the prior speed on close', () => {
    useClockControls.getState().setSpeed(3);
    useClockControls.getState().setOverlayOpen(true);
    expect(useClockControls.getState().isAutoPaused).toBe(true);
    expect(useClockControls.getState().speedBeforeAutoPause).toBe(3);

    useClockControls.getState().setOverlayOpen(false);
    expect(useClockControls.getState().isAutoPaused).toBe(false);
    expect(useClockControls.getState().speed).toBe(3);
  });
});
