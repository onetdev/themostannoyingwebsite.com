/**
 * Minimal, browser-wide privacy signal for off-device telemetry sinks.
 *
 * `globalPrivacyControl` is the modern "do not sell/share" signal;
 * `doNotTrack` is the older, still-deployed equivalent. An explicit opt-out must
 * win over any category allowlist.
 */
export function hasPrivacyOptOut(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }

  const navigatorWithGpc = navigator as Navigator & {
    globalPrivacyControl?: boolean;
  };
  const dnt = navigator.doNotTrack;

  return (
    navigatorWithGpc.globalPrivacyControl === true ||
    dnt === '1' ||
    dnt === 'yes'
  );
}
