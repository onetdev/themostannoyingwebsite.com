import {
  isNavigationPhaseVisible,
  type NavigationProgressPhase,
  transitionNavigationPhase,
} from './machine';

describe('navigation progress phase machine', () => {
  it('waits in pending for a new navigation and keeps trickling when restarted', () => {
    expect(transitionNavigationPhase('idle', 'NAVIGATION_STARTED')).toBe(
      'pending',
    );
    expect(transitionNavigationPhase('trickling', 'NAVIGATION_STARTED')).toBe(
      'trickling',
    );
    expect(transitionNavigationPhase('completing', 'NAVIGATION_STARTED')).toBe(
      'pending',
    );
  });

  it('shows after the flash guard', () => {
    expect(transitionNavigationPhase('pending', 'SHOW')).toBe('trickling');
  });

  it('drops pending and snaps trickling when the navigation settles', () => {
    expect(transitionNavigationPhase('pending', 'NAVIGATION_SETTLED')).toBe(
      'idle',
    );
    expect(transitionNavigationPhase('trickling', 'NAVIGATION_SETTLED')).toBe(
      'completing',
    );
    expect(transitionNavigationPhase('fading', 'NAVIGATION_SETTLED')).toBe(
      'fading',
    );
  });

  it('runs the finishing sequence back to idle', () => {
    expect(transitionNavigationPhase('completing', 'SNAP_DONE')).toBe('fading');
    expect(transitionNavigationPhase('fading', 'FADE_DONE')).toBe('idle');
    expect(transitionNavigationPhase('pending', 'FADE_DONE')).toBe('pending');
  });

  it.each<[NavigationProgressPhase, boolean]>([
    ['idle', false],
    ['pending', false],
    ['trickling', true],
    ['completing', true],
    ['fading', false],
  ])('reports visibility for %s', (phase, visible) => {
    expect(isNavigationPhaseVisible(phase)).toBe(visible);
  });

  it('keeps a late settle from regressing an in-flight finish', () => {
    expect(transitionNavigationPhase('completing', 'NAVIGATION_SETTLED')).toBe(
      'completing',
    );
    expect(transitionNavigationPhase('fading', 'NAVIGATION_SETTLED')).toBe(
      'fading',
    );
  });
});
