/**
 * Pure layout data for the model showcase grid, kept free of three.js so the
 * grid math can be unit-tested without WebGL.
 */
export const SHOWCASE_VISIBLE_ROWS = 3;
export const SHOWCASE_CELL_SPACING = 3.05;
export const SHOWCASE_ROW_SPACING = 3.35;

/** Level column centers, left to right, centered around zero. */
export function getLevelColumnX(level: number, maxLevels: number): number {
  const index = Math.max(0, Math.min(maxLevels - 1, level - 1));
  return (index - (maxLevels - 1) / 2) * SHOWCASE_CELL_SPACING;
}

/** Grid slot Y for the top visible slot (0) down to the bottom visible slot. */
export function getRowSlotY(slot: number): number {
  return ((SHOWCASE_VISIBLE_ROWS - 1) / 2 - slot) * SHOWCASE_ROW_SPACING;
}

export function getHeaderY(): number {
  return getRowSlotY(0) + SHOWCASE_ROW_SPACING * 0.56;
}

export interface ScrollWindow {
  topRow: number;
  maxTopRow: number;
  visibleRows: number;
}

export function createScrollWindow(totalRows: number): ScrollWindow {
  return {
    topRow: 0,
    maxTopRow: Math.max(0, totalRows - SHOWCASE_VISIBLE_ROWS),
    visibleRows: Math.min(totalRows, SHOWCASE_VISIBLE_ROWS),
  };
}

/** Moves the window by whole rows, clamped to the available rows. */
export function scrollWindowBy(
  window: ScrollWindow,
  deltaRows: number,
): ScrollWindow {
  const next = Math.max(
    0,
    Math.min(window.maxTopRow, window.topRow + Math.trunc(deltaRows)),
  );
  return next === window.topRow ? window : { ...window, topRow: next };
}

/** Row index range visible for a scroll window, plus each row's slot. */
export function getVisibleRows(
  window: ScrollWindow,
  totalRows: number,
): { rowIndex: number; slot: number }[] {
  const rows: { rowIndex: number; slot: number }[] = [];
  for (let slot = 0; slot < window.visibleRows; slot += 1) {
    const rowIndex = window.topRow + slot;
    if (rowIndex < totalRows) {
      rows.push({ rowIndex, slot });
    }
  }
  return rows;
}

export function isRowVisible(window: ScrollWindow, rowIndex: number): boolean {
  return (
    rowIndex >= window.topRow && rowIndex < window.topRow + window.visibleRows
  );
}
