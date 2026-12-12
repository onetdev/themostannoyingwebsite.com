/**
 * Pain-level rating thresholds shown by the header slider and the home pain
 * card. Values are percentages, descending so the first match is the active
 * clamp.
 */
export const PAIN_LEVEL_CLAMPS = [
  100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0,
] as const;

export type PainLevelClamp = (typeof PAIN_LEVEL_CLAMPS)[number];

export function getPainLevelClamp(percentage: number): PainLevelClamp {
  const rounded = Math.floor(percentage);

  return (
    PAIN_LEVEL_CLAMPS.find((value) => value <= rounded) ??
    PAIN_LEVEL_CLAMPS[PAIN_LEVEL_CLAMPS.length - 1]
  );
}
