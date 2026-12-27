import type { StatSnapshot } from '../../../game';

export function formatElapsed(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function toChartData(history: readonly StatSnapshot[]) {
  return history.map((sample) => ({
    ...sample,
    label: formatElapsed(sample.at),
  }));
}
