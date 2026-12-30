import {
  computePausePixelOutSize,
  computePausePixelSize,
  easeInOutCubic,
  PAUSE_MAX_PIXEL_SIZE,
  PAUSE_PIXEL_RAMP_MS,
  toDeviceBlockSize,
} from './pause-effect';

describe('pause pixel effect ramp', () => {
  it('starts at 1px and reaches the max block size after the ramp', () => {
    expect(computePausePixelSize(0)).toBe(1);
    expect(computePausePixelSize(-5)).toBe(1);
    expect(computePausePixelSize(PAUSE_PIXEL_RAMP_MS)).toBeCloseTo(
      PAUSE_MAX_PIXEL_SIZE,
    );
    expect(computePausePixelSize(PAUSE_PIXEL_RAMP_MS * 2)).toBeCloseTo(
      PAUSE_MAX_PIXEL_SIZE,
    );
  });

  it('grows monotonically on the eased curve', () => {
    let previous = 0;
    for (let ms = 0; ms <= PAUSE_PIXEL_RAMP_MS; ms += 25) {
      const size = computePausePixelSize(ms);
      expect(size).toBeGreaterThanOrEqual(previous);
      previous = size;
    }
    // Eased curve: at half time the geometric midpoint has been reached.
    expect(computePausePixelSize(PAUSE_PIXEL_RAMP_MS / 2)).toBeCloseTo(
      Math.sqrt(PAUSE_MAX_PIXEL_SIZE),
    );
    // Late in the ramp the curve has already covered most of the growth.
    expect(
      computePausePixelSize((PAUSE_PIXEL_RAMP_MS * 3) / 4),
    ).toBeGreaterThan(Math.sqrt(PAUSE_MAX_PIXEL_SIZE) + 3);
  });

  it('ramps out from the current size back to 1px', () => {
    expect(computePausePixelOutSize(0, 9)).toBe(9);
    expect(computePausePixelOutSize(PAUSE_PIXEL_RAMP_MS, 9)).toBe(1);
    expect(computePausePixelOutSize(PAUSE_PIXEL_RAMP_MS / 2, 9)).toBeLessThan(
      9,
    );
  });

  it('scales the block size by device pixel ratio', () => {
    expect(toDeviceBlockSize(15, 1)).toBe(15);
    expect(toDeviceBlockSize(15, 2)).toBe(30);
    expect(toDeviceBlockSize(1, 0)).toBe(1);
  });

  it('eases symmetrically at the ends', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});
