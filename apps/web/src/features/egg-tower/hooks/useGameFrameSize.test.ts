import {
  computeGameFrameSize,
  type GameFrameSize,
  MAX_FRAME_ASPECT,
  MIN_FRAME_ASPECT,
} from './useGameFrameSize';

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

    expect(size.width / size.height).toBeCloseTo(MIN_FRAME_ASPECT);
    expect(size.height).toBeCloseTo(1200 - 80 - 24);
  });

  it('clamps very wide windows to the maximum ultrawide aspect', () => {
    const size = requireSize(
      computeGameFrameSize({
        containerWidth: 4000,
        viewportWidth: 2560,
        viewportHeight: 800,
        frameTop: 60,
      }),
    );

    expect(size.width / size.height).toBeCloseTo(MAX_FRAME_ASPECT);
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

  it('returns null when the frame is not measurable', () => {
    expect(
      computeGameFrameSize({
        containerWidth: 0,
        viewportWidth: 1440,
        viewportHeight: 900,
        frameTop: 0,
      }),
    ).toBeNull();
    expect(
      computeGameFrameSize({
        containerWidth: 640,
        viewportWidth: 0,
        viewportHeight: 900,
        frameTop: 0,
      }),
    ).toBeNull();
  });
});
