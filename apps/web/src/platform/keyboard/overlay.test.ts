/**
 * @jest-environment jsdom
 */
import { hasBlockingOverlay } from './overlay';

describe('hasBlockingOverlay', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.removeAttribute('data-shorts-player');
  });

  it('is false for a plain page', () => {
    expect(hasBlockingOverlay()).toBe(false);
  });

  it.each([
    'dialog-content',
    'sheet-content',
    'select-content',
    'popover-content',
    'navigation-menu-content',
  ])('detects the %s popup', (slot) => {
    const popup = document.createElement('div');
    popup.dataset.slot = slot;
    document.body.append(popup);

    expect(hasBlockingOverlay()).toBe(true);
  });

  it('detects a generic dialog role', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);

    expect(hasBlockingOverlay()).toBe(true);
  });

  it('detects the shorts player body marker', () => {
    document.body.dataset.shortsPlayer = 'true';

    expect(hasBlockingOverlay()).toBe(true);
  });

  it('yields the keyboard while focus is inside a keyboard-owner surface', () => {
    const owner = document.createElement('div');
    owner.setAttribute('data-keyboard-owner', '');
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    owner.append(canvas);
    const outside = document.createElement('button');
    document.body.append(owner, outside);

    canvas.focus();
    expect(hasBlockingOverlay()).toBe(true);

    outside.focus();
    expect(hasBlockingOverlay()).toBe(false);
  });
});
