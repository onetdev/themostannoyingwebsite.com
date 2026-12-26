'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '@/platform/events/event-bus';

type PriorityCounts = { high: number; low: number };

/**
 * Tracks named runtime resources (for example a WebGL game or an audio
 * session) so other layers can adapt while they are active.
 *
 * Registrations are ref-counted per name. The effective priority of a name is
 * the highest active registration: `high` wins while any high-priority
 * registration is active, otherwise `low`. Events fire on the 0 ↔ 1 name
 * transition and whenever the effective priority changes.
 */
const activeResources = new Map<string, PriorityCounts>();
const listeners = new Set<() => void>();

function effectivePriority(counts: PriorityCounts): RuntimeAllocationPriority {
  return counts.high > 0 ? 'high' : 'low';
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAnyActiveSnapshot() {
  return activeResources.size > 0;
}

function getHighPrioritySnapshot() {
  for (const counts of activeResources.values()) {
    if (counts.high > 0) {
      return true;
    }
  }
  return false;
}

function getServerSnapshot() {
  return false;
}

export interface RegisterRuntimeResourceOptions {
  allocationPriority?: RuntimeAllocationPriority;
}

/**
 * Marks a named runtime resource as active until the returned release
 * function runs. Re-registering an already active name warns, ref-counts the
 * additional registration, and escalates the effective priority when needed.
 */
export function registerRuntimeResource(
  name: string,
  { allocationPriority = 'low' }: RegisterRuntimeResourceOptions = {},
): () => void {
  const existing = activeResources.get(name);
  if (existing) {
    console.warn(
      `[runtime-resources] "${name}" is already registered; re-registering with allocationPriority "${allocationPriority}".`,
    );
    const previousPriority = effectivePriority(existing);
    existing[allocationPriority] += 1;
    const nextPriority = effectivePriority(existing);
    if (nextPriority !== previousPriority) {
      emit('runtime:resource-active', {
        name,
        allocationPriority: nextPriority,
      });
      notify();
    }
  } else {
    activeResources.set(name, {
      high: allocationPriority === 'high' ? 1 : 0,
      low: allocationPriority === 'low' ? 1 : 0,
    });
    emit('runtime:resource-active', { name, allocationPriority });
    notify();
  }

  let released = false;
  return () => {
    if (released) {
      return;
    }
    released = true;

    const counts = activeResources.get(name);
    if (!counts) {
      return;
    }
    const previousPriority = effectivePriority(counts);
    counts[allocationPriority] = Math.max(0, counts[allocationPriority] - 1);
    if (counts.high + counts.low === 0) {
      activeResources.delete(name);
      emit('runtime:resource-inactive', {
        name,
        allocationPriority: previousPriority,
      });
      notify();
      return;
    }

    const nextPriority = effectivePriority(counts);
    if (nextPriority !== previousPriority) {
      emit('runtime:resource-active', {
        name,
        allocationPriority: nextPriority,
      });
      notify();
    }
  };
}

/** Registers a runtime resource for as long as the calling component is mounted. */
export function useRuntimeResourceRegistration(
  name: string,
  options?: RegisterRuntimeResourceOptions,
): void {
  const allocationPriority = options?.allocationPriority ?? 'low';
  useEffect(
    () => registerRuntimeResource(name, { allocationPriority }),
    [name, allocationPriority],
  );
}

/** True while at least one runtime resource is registered. */
export function useHasActiveRuntimeResource(): boolean {
  return useSyncExternalStore(
    subscribe,
    getAnyActiveSnapshot,
    getServerSnapshot,
  );
}

/** True while any registered runtime resource has `high` allocation priority. */
export function useHasHighPriorityResource(): boolean {
  return useSyncExternalStore(
    subscribe,
    getHighPrioritySnapshot,
    getServerSnapshot,
  );
}
