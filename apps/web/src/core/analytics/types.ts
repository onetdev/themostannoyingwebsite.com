/**
 * Umami's tracker functions accept a flat data object of JSON primitives.
 * See https://umami.is/docs/tracker-functions (Event Data Limits).
 */
export type UmamiEventData = Record<string, string | number | boolean>;

export interface UmamiTracker {
  /** Track a pageview (no args) or a named custom event with data. */
  track: (name?: string, data?: UmamiEventData) => void;
  identify?: (id: string, data?: UmamiEventData) => void;
}

declare global {
  interface Window {
    /**
     * Installed by the Umami tracker script. Absent until the `afterInteractive`
     * script loads, and permanently absent when analytics is not configured or
     * the script is blocked.
     */
    umami?: UmamiTracker;
  }
}
