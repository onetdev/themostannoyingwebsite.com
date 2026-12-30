/**
 * @jest-environment jsdom
 */
import {
  focusGameCanvas,
  focusGameCanvasIfIdle,
  getGameCanvas,
  restoreGameFocus,
} from './game-focus';

describe('game-focus helpers', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('finds the canvas inside the game frame or returns a canvas itself', () => {
    const frame = document.createElement('div');
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    frame.append(canvas);
    document.body.append(frame);

    expect(getGameCanvas(frame)).toBe(canvas);
    expect(getGameCanvas(canvas)).toBe(canvas);
    expect(getGameCanvas(document.createElement('div'))).toBeNull();
    expect(getGameCanvas(null)).toBeNull();
  });

  it('focuses the canvas without scrolling', () => {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    const focus = jest.spyOn(canvas, 'focus');
    document.body.append(canvas);

    focusGameCanvas(canvas);

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(canvas);
  });

  it('auto-focuses only when nothing else owns focus', () => {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    const input = document.createElement('input');
    document.body.append(canvas, input);

    input.focus();
    focusGameCanvasIfIdle(canvas);
    expect(document.activeElement).toBe(input);

    input.blur();
    focusGameCanvasIfIdle(canvas);
    expect(document.activeElement).toBe(canvas);
  });

  it('restores focus after an overlay closes unless another dialog owns it', () => {
    const frame = document.createElement('div');
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    const overlayButton = document.createElement('button');
    frame.append(canvas, overlayButton);
    const modal = document.createElement('div');
    modal.setAttribute('role', 'dialog');
    const modalButton = document.createElement('button');
    modal.append(modalButton);
    document.body.append(frame, modal);

    overlayButton.blur();
    restoreGameFocus(frame);
    expect(document.activeElement).toBe(canvas);

    modalButton.focus();
    restoreGameFocus(frame);
    expect(document.activeElement).toBe(modalButton);
  });
});
