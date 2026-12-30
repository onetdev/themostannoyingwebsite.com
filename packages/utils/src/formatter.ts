export const formatCurrency = (
  amount: number,
  currency: string = 'USD',
  locale: string = 'en-US',
): string => {
  return new Intl.NumberFormat(locale, {
    currency,
    style: 'currency',
  }).format(amount);
};

/**
 * Compact currency for tight HUD slots: exact currency below 1,000, otherwise
 * abbreviated to K / M / B / T with up to one decimal (`$47.7K`, `$1.2M`).
 */
export const formatCompactCurrency = (
  amount: number,
  currency: string = 'USD',
  locale: string = 'en-US',
): string => {
  if (Math.abs(amount) < 1000) {
    return formatCurrency(amount, currency, locale);
  }
  return new Intl.NumberFormat(locale, {
    currency,
    style: 'currency',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
};

/**
 * Formats a given number of seconds into a HH:MM:SS string.
 *
 * @param totalSeconds - The total number of seconds to format.
 * @returns A string in the format HH:MM:SS.
 */
export function formatSecondsToHHMMSS(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);

  const paddedHours = hours.toString().padStart(2, '0');
  const paddedMinutes = minutes.toString().padStart(2, '0');
  const paddedSeconds = seconds.toString().padStart(2, '0');

  return `${paddedHours}:${paddedMinutes}:${paddedSeconds}`;
}
