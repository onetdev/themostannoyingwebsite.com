/**
 * @jest-environment jsdom
 */
import { bindCameraControls, wheelZoomFactor } from './controls';

describe('wheel zoom factor', () => {
  it('zooms out on positive scroll and in on negative scroll', () => {
    expect(wheelZoomFactor(100)).toBeGreaterThan(1);
    expect(wheelZoomFactor(-100)).toBeLessThan(1);
    expect(wheelZoomFactor(0)).toBe(1);
  });

  it('is gentle: a 100px notch changes zoom by roughly 6%', () => {
    expect(wheelZoomFactor(100)).toBeCloseTo(Math.exp(0.06), 5);
    expect(wheelZoomFactor(100) - 1).toBeLessThan(0.07);
  });
});

function makeControls() {
  const canvas = document.createElement('canvas');
  const keyboardTarget = document.createElement('div');
  const camera = {
    rotateBy: jest.fn(),
    zoomBy: jest.fn(),
  };
  const controls = bindCameraControls({
    canvas,
    keyboardTarget,
    camera: camera as never,
    isEnabled: () => true,
  });
  return { canvas, keyboardTarget, camera, controls };
}

function keyDown(target: EventTarget, key: string) {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

describe('bindCameraControls keyboard scoping', () => {
  it('rotates and zooms on keys dispatched from the keyboard owner', () => {
    const { keyboardTarget, camera, controls } = makeControls();

    keyDown(keyboardTarget, 'q');
    expect(camera.rotateBy).toHaveBeenCalledWith(-1);

    keyDown(keyboardTarget, 'e');
    expect(camera.rotateBy).toHaveBeenCalledWith(1);

    keyDown(keyboardTarget, 'r');
    keyDown(keyboardTarget, 'f');
    expect(camera.zoomBy).toHaveBeenCalledTimes(2);

    controls.dispose();
  });

  it('ignores camera keys dispatched outside the keyboard owner', () => {
    const { camera, controls } = makeControls();

    const event = keyDown(window, 'q');
    expect(event.defaultPrevented).toBe(false);
    expect(camera.rotateBy).not.toHaveBeenCalled();
    expect(camera.zoomBy).not.toHaveBeenCalled();

    controls.dispose();
  });

  it('stops handling keys after disposal', () => {
    const { keyboardTarget, camera, controls } = makeControls();
    controls.dispose();

    keyDown(keyboardTarget, 'q');
    expect(camera.rotateBy).not.toHaveBeenCalled();
  });
});
