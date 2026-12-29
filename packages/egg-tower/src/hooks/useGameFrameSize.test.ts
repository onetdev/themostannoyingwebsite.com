import { uiConfig } from '#/config';
import { computeGameFrameSize, type GameFrameSize } from './useGameFrameSize';

function requireSize(size: GameFrameSize | null): GameFrameSize {
  expect(size).not.toBeNull();
  if (!size) {
    throw new Error('expected measurable frame dimensions');
  }
  return size;
}

describe('computeGameFrameSize', () => {
  it('matches the clamped window aspect when the container has room', () => {
    expect(
      computeGameFrameSize({
        containerWidth: 1600,
        viewportWidth: 1440,
        viewportHeight: 900,
        frameTop: 100,
      }),
    ).toEqual({
      height: 900 - 100 - 24,
      width: (900 - 100 - 24) * (1440 / 900),
    });
  });

  it('clamps very tall windows to the minimum portrait aspect', () => {
    const size = requireSize(
      computeGameFrameSize({
        containerWidth: 2000,
        viewportWidth: 390,
        viewportHeight: 1200,
        frameTop: 80,
      }),
    );

    expect(size.width / size.height).toBeCloseTo(uiConfig.frame.minAspect);
    expect(size.height).toBeCloseTo(1200 - 80 - 24);
  });

  it('fits within the container width before the viewport height', () => {
    const size = requireSize(
      computeGameFrameSize({
        containerWidth: 640,
        viewportWidth: 1440,
        viewportHeight: 900,
        frameTop: 80,
      }),
    );

    expect(size.width).toBeCloseTo(640);
    expect(size.width / size.height).toBeCloseTo(1440 / 900);
  });

  it('never shrinks below the minimum frame height', () => {
    const size = requireSize(
      computeGameFrameSize({
        containerWidth: 1600,
        viewportWidth: 1280,
        viewportHeight: 200,
        frameTop: 170,
      }),
    );

    expect(size.height).toBeCloseTo(240);
  });
});
