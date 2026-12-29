import { transitionUfoPhase } from './ufo-phase';

describe('ufo phase machine', () => {
  it('advances arriving -> beaming -> leaving', () => {
    expect(transitionUfoPhase('arriving', 'ARRIVED')).toBe('beaming');
    expect(transitionUfoPhase('beaming', 'ARRIVED')).toBe('beaming');
    expect(transitionUfoPhase('arriving', 'BEAM_COMPLETE')).toBe('arriving');
    expect(transitionUfoPhase('beaming', 'BEAM_COMPLETE')).toBe('leaving');
    expect(transitionUfoPhase('leaving', 'BEAM_COMPLETE')).toBe('leaving');
  });

  it('only aborts a saucer still flying in', () => {
    expect(transitionUfoPhase('arriving', 'ABORT')).toBe('leaving');
    expect(transitionUfoPhase('beaming', 'ABORT')).toBe('beaming');
    expect(transitionUfoPhase('leaving', 'ABORT')).toBe('leaving');
  });
});
