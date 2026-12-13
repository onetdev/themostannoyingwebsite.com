export type ShortCodeEntry = {
  key: string;
  shortCode: string;
};

/**
 * Rejects malformed or duplicated experiment short codes at registry load.
 * Short codes are rendered as cross-language-stable identifiers, so they must
 * stay four A-Z letters and unique across the public registry.
 */
export function assertValidShortCodes(
  entries: readonly ShortCodeEntry[],
): void {
  const owners = new Map<string, string>();

  for (const { key, shortCode } of entries) {
    if (!/^[A-Z]{4}$/.test(shortCode)) {
      throw new Error(
        `Experiment "${key}" has invalid short code "${shortCode}"; expected four A-Z letters`,
      );
    }

    const owner = owners.get(shortCode);

    if (owner !== undefined) {
      throw new Error(
        `Duplicate experiment short code "${shortCode}" in "${key}" and "${owner}"`,
      );
    }

    owners.set(shortCode, key);
  }
}
