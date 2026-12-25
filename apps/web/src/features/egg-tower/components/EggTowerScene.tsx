'use client';

import { useTranslations } from 'next-intl';
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { useRuntimeResourceRegistration } from '@/platform/events/runtime-resources';
import {
  type GameInput,
  type GameState,
  MAX_STEP_SECONDS,
  type SimulationEvent,
  type Vec2,
} from '../game';
import {
  createFarmScene,
  type SceneHandle,
  type StationTitleResolver,
} from '../render/scene';
import { useClockControls } from '../stores/clock-controls';

export interface EggTowerSceneProps {
  stateRef: RefObject<GameState>;
  movementRef: RefObject<GameInput>;
  /** True while an HTML overlay/modal is open: blocks canvas input. */
  isInputBlocked?: () => boolean;
  onPick: (point: Vec2) => void;
  onFallback: () => void;
  resolveStationTitle: StationTitleResolver;
  /** Island seed to build the scene with; defaults to the state's seed. */
  islandSeed?: number;
  /** Receives the simulation events and resulting state for each tick. */
  onSimulationEvents?: (
    events: readonly SimulationEvent[],
    next: GameState,
  ) => void;
}

/**
 * Owns the WebGL canvas and the game clock. The simulation lives in the game
 * module; this component only pumps it, renders the snapshot and keeps a
 * one-frame-per-tick relationship between the HUD and the 3D scene.
 */
export function EggTowerScene({
  stateRef,
  movementRef,
  isInputBlocked,
  onPick,
  onFallback,
  resolveStationTitle,
  islandSeed,
  onSimulationEvents,
}: EggTowerSceneProps) {
  useRuntimeResourceRegistration('egg-tower', {
    allocationPriority: 'high',
  });
  const t = useTranslations('eggTower');
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const feedLabel = {
    title: t('pond.feedTitle'),
    cost: t('pond.feedCost'),
    lockedLabel: t('pond.feedLocked'),
  };
  const handlersRef = useRef({
    onPick,
    onFallback,
    resolveStationTitle,
    islandSeed,
    onSimulationEvents,
    feedLabel,
    isInputBlocked,
  });
  handlersRef.current = {
    onPick,
    onFallback,
    resolveStationTitle,
    islandSeed,
    onSimulationEvents,
    feedLabel,
    isInputBlocked,
  };

  // The scene is created once; station labels resolve through a ref so
  // translation updates don't tear down WebGL.
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }

    let scene: SceneHandle | null = null;
    try {
      scene = createFarmScene(canvas, {
        islandSeed:
          handlersRef.current.islandSeed ?? stateRef.current.islandSeed,
        resolveStationTitle: (station) =>
          handlersRef.current.resolveStationTitle(station),
        resolvePondFeedLabel: () => handlersRef.current.feedLabel,
        isInputBlocked: () => handlersRef.current.isInputBlocked?.() === true,
      });
    } catch {
      handlersRef.current.onFallback();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let isHidden = document.hidden;

    const handleVisibility = () => {
      isHidden = document.hidden;
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Measure the wrapper instead of the canvas itself so the canvas is not
    // locked to its initial 1x1 layout size.
    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        scene?.resize(rect.width, rect.height);
      }
    };
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(container);
    window.addEventListener('resize', resize);
    resize();

    const pump = (now: number) => {
      rafId = requestAnimationFrame(pump);
      if (isHidden) {
        lastTime = now;
        return;
      }

      const realDelta = Math.min(
        Math.max((now - lastTime) / 1000, 0),
        MAX_STEP_SECONDS,
      );
      lastTime = now;
      const clock = useClockControls.getState();
      if (clock.isPaused || clock.isAutoPaused) {
        // Paused: skip simulation and animation work; the canvas keeps
        // rendering the last frame (requestAnimationFrame already scheduled).
        return;
      }
      const deltaSeconds = realDelta * clock.speed;

      const next = scene?.tick({
        state: stateRef.current,
        input: movementRef.current,
        deltaSeconds,
        onPick: (point) => handlersRef.current.onPick(point),
        onSimulationEvents: (events, next) =>
          handlersRef.current.onSimulationEvents?.(events, next),
      });
      if (next) {
        stateRef.current = next;
      }
    };

    rafId = requestAnimationFrame(pump);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      scene?.destroy();
    };
  }, [stateRef, movementRef]);

  return (
    <div ref={containerRef} className="size-full">
      <canvas
        ref={canvasRef}
        className="block size-full touch-none"
        role="img"
        aria-label={t('game.canvasLabel')}
      />
    </div>
  );
}
