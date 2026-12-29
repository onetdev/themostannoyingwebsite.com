'use client';

import { type EggTowerAchievementEvent, EggTowerGame } from '@maw/egg-tower';
import dynamic from 'next/dynamic';
import { useCallback } from 'react';
import { env } from '@/config/env';
import { emit } from '@/platform/events/event-bus';
import { useRuntimeResourceRegistration } from '@/platform/events/runtime-resources';
import { useUserPreferencesStore } from '@/stores';

// Route-scoped lazy boundary: the three.js scene chunk is fetched only on the
// games route and never during SSR (ADR 49).
const EggTowerScene = dynamic(
  () => import('@maw/egg-tower/scene').then((module) => module.EggTowerScene),
  { ssr: false },
);

/**
 * Web adapter for the standalone Egg Tower package. Bridges the app-owned
 * seams: sound preference store, achievement event bus, runtime resource
 * registration and the lazy-loaded WebGL scene boundary.
 */
export function EggTowerGameClient() {
  const enableSound = useUserPreferencesStore((state) => state.enableSound);
  const setEnableSound = useUserPreferencesStore(
    (state) => state.setEnableSound,
  );

  useRuntimeResourceRegistration('egg-tower', {
    allocationPriority: 'high',
  });

  const handleAchievement = useCallback((event: EggTowerAchievementEvent) => {
    emit('egg-tower:achievement', event);
  }, []);

  return (
    <div data-track-section="games:egg-tower">
      <EggTowerGame
        sceneComponent={EggTowerScene}
        enableSound={enableSound}
        onEnableSoundChange={setEnableSound}
        onAchievement={handleAchievement}
        isDevelopment={env.isDevelopment}
      />
    </div>
  );
}
