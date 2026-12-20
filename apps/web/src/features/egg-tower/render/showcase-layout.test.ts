import {
  createScrollWindow,
  getHeaderY,
  getLevelColumnX,
  getRowSlotY,
  getVisibleRows,
  isRowVisible,
  SHOWCASE_CELL_SPACING,
  scrollWindowBy,
} from './showcase-layout';

describe('egg tower showcase layout', () => {
  it('centers level columns around zero', () => {
    expect(getLevelColumnX(1, 5)).toBeCloseTo(-2 * SHOWCASE_CELL_SPACING);
    expect(getLevelColumnX(3, 5)).toBeCloseTo(0);
    expect(getLevelColumnX(5, 5)).toBeCloseTo(2 * SHOWCASE_CELL_SPACING);
    expect(getLevelColumnX(1, 3)).toBeCloseTo(-SHOWCASE_CELL_SPACING);
    expect(getLevelColumnX(3, 3)).toBeCloseTo(SHOWCASE_CELL_SPACING);
  });

  it('clamps out-of-range level columns to the available columns', () => {
    expect(getLevelColumnX(0, 3)).toBe(getLevelColumnX(1, 3));
    expect(getLevelColumnX(9, 3)).toBe(getLevelColumnX(3, 3));
  });

  it('places three rows around the vertical center below the header', () => {
    expect(getRowSlotY(0)).toBeGreaterThan(getRowSlotY(1));
    expect(getRowSlotY(1)).toBeGreaterThan(getRowSlotY(2));
    expect(getRowSlotY(0) + getRowSlotY(2)).toBeCloseTo(0);
    expect(getHeaderY()).toBeGreaterThan(getRowSlotY(0));
  });

  it('shows only three rows at a time and scrolls one row at a time', () => {
    const window = createScrollWindow(13);
    expect(window.visibleRows).toBe(3);
    expect(window.maxTopRow).toBe(10);
    expect(getVisibleRows(window, 13)).toEqual([
      { rowIndex: 0, slot: 0 },
      { rowIndex: 1, slot: 1 },
      { rowIndex: 2, slot: 2 },
    ]);

    const down = scrollWindowBy(window, 1);
    expect(down.topRow).toBe(1);
    expect(isRowVisible(down, 0)).toBe(false);
    expect(isRowVisible(down, 1)).toBe(true);
    expect(isRowVisible(down, 3)).toBe(true);
    expect(isRowVisible(down, 4)).toBe(false);

    const bottom = scrollWindowBy(down, 50);
    expect(bottom.topRow).toBe(10);
    expect(getVisibleRows(bottom, 13)).toEqual([
      { rowIndex: 10, slot: 0 },
      { rowIndex: 11, slot: 1 },
      { rowIndex: 12, slot: 2 },
    ]);
    expect(scrollWindowBy(bottom, 1)).toBe(bottom);

    const top = scrollWindowBy(bottom, -50);
    expect(top.topRow).toBe(0);
    expect(scrollWindowBy(top, -1)).toBe(top);
  });

  it('handles fewer rows than the visible window', () => {
    const window = createScrollWindow(2);
    expect(window.visibleRows).toBe(2);
    expect(window.maxTopRow).toBe(0);
    expect(getVisibleRows(window, 2)).toHaveLength(2);
  });
});
