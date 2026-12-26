export type EggStackLayout = 'grid' | 'tower' | 'row' | 'crate';

/** Local position of the Nth egg for each stack layout. */
export function getEggSlotPosition(
  layout: EggStackLayout,
  index: number,
): [number, number, number] {
  if (layout === 'tower') {
    const sway = [0, 0.045, -0.04, 0.03][index % 4] ?? 0;
    return [sway, 0.18 + index * 0.27, -0.02];
  }
  if (layout === 'row') {
    return [index * 0.3 - 0.15, 0.16, 0];
  }
  if (layout === 'crate') {
    const column = index % 2;
    const row = Math.floor(index / 2) % 2;
    const layer = Math.floor(index / 4);
    return [
      column === 0 ? -0.13 : 0.13,
      0.26 + layer * 0.34,
      row === 0 ? -0.13 : 0.13,
    ];
  }
  return [
    (index % 2 === 0 ? -1 : 1) * 0.13,
    0.18 + Math.floor(index / 2) * 0.32,
    (index % 3 === 0 ? 0.05 : 0) - 0.02,
  ];
}
