import en from '../../i18n/en';
import {
  getShowcaseVariantName,
  SHOWCASE_ROWS,
  type ShowcaseRow,
} from './showcase-models';

describe('egg tower showcase models', () => {
  it('keeps the 15 model families and excludes removed upgrade tracks', () => {
    expect(SHOWCASE_ROWS).toHaveLength(15);
    const ids = SHOWCASE_ROWS.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const removed of ['market', 'irrigation', 'guardDog'] as const) {
      expect(ids).not.toContain(removed);
    }
  });

  it('loads the cattle-area row from the existing dairy-l1..l3 GLBs', () => {
    const row = SHOWCASE_ROWS.find((entry) => entry.id === 'dairy');
    expect(row).toBeDefined();
    const levels = [1, 2, 3].map((level) =>
      getShowcaseVariantName(row as ShowcaseRow, level),
    );
    expect(levels).toEqual(['dairy-l1.glb', 'dairy-l2.glb', 'dairy-l3.glb']);
  });

  it('maps single-variant rows to their own GLB name', () => {
    const worker = SHOWCASE_ROWS.find((entry) => entry.id === 'worker');
    expect(worker).toBeDefined();
    expect(getShowcaseVariantName(worker as ShowcaseRow, 1)).toBe('worker.glb');
  });

  it('has a localized showcase label for every row and names the cattle area', () => {
    const labels = en.showcase.labels as Record<string, string | undefined>;
    for (const row of SHOWCASE_ROWS) {
      expect(labels[row.id]).toBeTruthy();
    }
    expect(labels.dairy).toBe('Cattle area');
  });
});
