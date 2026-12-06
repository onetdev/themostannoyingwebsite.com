/**
 * Framework-free store for the global SPA navigation progress bar.
 *
 * The App Router exposes no navigation-start event, so intent is reported here
 * from a handful of client triggers (anchor clicks, back/forward, and the
 * locale-aware router wrapper). Components subscribe through
 * `useSyncExternalStore`.
 */
export type NavigationProgressStatus = 'idle' | 'loading';

export interface NavigationProgressSnapshot {
  readonly status: NavigationProgressStatus;
  /** Increments on every start so subscribers can restart their animation. */
  readonly navigationId: number;
}

type Listener = () => void;

const IDLE_SNAPSHOT: NavigationProgressSnapshot = {
  status: 'idle',
  navigationId: 0,
};

let snapshot: NavigationProgressSnapshot = IDLE_SNAPSHOT;
const listeners = new Set<Listener>();

const publish = (next: NavigationProgressSnapshot) => {
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
};

/**
 * Marks a client-side navigation as in flight. Calling it again while loading
 * starts a new navigation cycle (e.g. a second click before the first route
 * finished rendering).
 */
export function startNavigation(): void {
  publish({
    status: 'loading',
    navigationId: snapshot.navigationId + 1,
  });
}

/** Marks the in-flight navigation as finished; no-op when already idle. */
export function completeNavigation(): void {
  if (snapshot.status === 'idle') {
    return;
  }

  publish({
    status: 'idle',
    navigationId: snapshot.navigationId,
  });
}

export function subscribeToNavigationProgress(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getNavigationProgressSnapshot(): NavigationProgressSnapshot {
  return snapshot;
}

/** Server renderers always start idle; navigations only exist in the browser. */
export function getNavigationProgressServerSnapshot(): NavigationProgressSnapshot {
  return IDLE_SNAPSHOT;
}
