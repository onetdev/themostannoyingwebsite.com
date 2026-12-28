import {
  type FadePhase,
  type ResourceActivityEvent,
  transitionFadePhase,
} from './resource-fade-machine';

const active = {
  type: 'ACTIVE_CHANGED',
  isActive: true,
  isReducedMotion: false,
} as const;
const idle = {
  type: 'ACTIVE_CHANGED',
  isActive: false,
  isReducedMotion: false,
} as const;

describe('resource fade phase machine', () => {
  it('fades out when a resource becomes active', () => {
    expect(transitionFadePhase('visible', active)).toBe('fading-out');
    expect(transitionFadePhase('hidden', active)).toBe('hidden');
  });

  it('skips transitions under reduced motion', () => {
    expect(
      transitionFadePhase('visible', {
        type: 'ACTIVE_CHANGED',
        isActive: true,
        isReducedMotion: true,
      }),
    ).toBe('hidden');
    expect(
      transitionFadePhase('hidden', {
        type: 'ACTIVE_CHANGED',
        isActive: false,
        isReducedMotion: true,
      }),
    ).toBe('visible');
  });

  it('fades back in once the resource releases', () => {
    expect(transitionFadePhase('hidden', idle)).toBe('entering');
    expect(transitionFadePhase('fading-out', idle)).toBe('entering');
    expect(transitionFadePhase('visible', idle)).toBe('visible');
  });

  it('completes each fade on its terminal event', () => {
    expect(transitionFadePhase('fading-out', { type: 'FADE_TIMEOUT' })).toBe(
      'hidden',
    );
    expect(transitionFadePhase('visible', { type: 'FADE_TIMEOUT' })).toBe(
      'visible',
    );
    expect(transitionFadePhase('fading-out', { type: 'TRANSITION_END' })).toBe(
      'hidden',
    );
    expect(transitionFadePhase('entering', { type: 'ENTER_FRAME' })).toBe(
      'visible',
    );
    expect(transitionFadePhase('hidden', { type: 'ENTER_FRAME' })).toBe(
      'hidden',
    );
  });

  it('accepts every event from every phase', () => {
    const phases: FadePhase[] = ['visible', 'fading-out', 'hidden', 'entering'];
    const events: ResourceActivityEvent[] = [
      active,
      idle,
      { type: 'FADE_TIMEOUT' },
      { type: 'ENTER_FRAME' },
      { type: 'TRANSITION_END' },
    ];

    for (const phase of phases) {
      for (const event of events) {
        expect(() => transitionFadePhase(phase, event)).not.toThrow();
      }
    }
  });
});
