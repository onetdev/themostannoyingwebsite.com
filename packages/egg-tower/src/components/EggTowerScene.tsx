'use client';

import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { clockConfig } from '#/config';
import type { GameInput, GameState, SimulationEvent, Vec2 } from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import { createPauseEffect } from '#/render/pause-effect';
import {
  createFarmScene,
  type SceneHandle,
  type StationTitleResolver,
} from '#/render/scene';
import { selectIsPaused, useClockControls } from '#/stores/clock-controls';
import { focusGameCanvas, focusGameCanvasIfIdle } from '#/utils/game-focus';

export interface EggTowerSceneProps {
  stateRef: RefObject<GameState>;
  movementRef: RefObject<GameInput>;
  /** True while an HTML overlay/modal is open: blocks canvas input. */
  isInputBlocked?: () => boolean;
  /** Keyboard owner element (the game frame); keyboard input is scoped to it. */
  keyboardTargetRef?: RefObject<HTMLElement | null>;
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
  /**
   * Host-provided development flag. Enables automatic scene rebuilds when the
   * WebGL context is lost or a tick throws (dev remounts / Fast Refresh would
   * otherwise leave a dead canvas). Off by default so production hosts need
   * not pass it.
   */
  isDevelopment?: boolean;
}

/** Dev-only recovery budget: at most this many rebuilds per rolling window. */
export const SCENE_RECOVERY_LIMIT = 3;
export const SCENE_RECOVERY_WINDOW_MS = 30_000;

/**
 * Owns the WebGL canvas and the game clock. The simulation lives in the game
 * module; this component only pumps it, renders the snapshot and keeps a
 * one-frame-per-tick relationship between the HUD and the 3D scene.
 *
 * In development each scene instance gets its own `<canvas>` and the scene is
 * rebuilt automatically when the WebGL context is lost or a tick throws (Fast
 * Refresh remounts and hot reloads otherwise leave a dead canvas without an
 * error). Production keeps the plain single-mount scene and fallback screen.
 */
export function EggTowerScene({
  stateRef,
  movementRef,
  isInputBlocked,
  keyboardTargetRef,
  onPick,
  onFallback,
  resolveStationTitle,
  islandSeed,
  onSimulationEvents,
  isDevelopment = false,
}: EggTowerSceneProps) {
  const t = useTranslations();
  const containerRef = useRef<HTMLDivElement>(null);
  // Bumped on every dev recovery so the effect destroys the old scene, mounts
  // a fresh <canvas> and builds a new WebGL context.
  const [generation, setGeneration] = useState(0);
  const recoveryTimesRef = useRef<number[]>([]);
  const feedLabel = {
    title: t('pond.feedTitle'),
    cost: t('pond.feedCost'),
    lockedLabel: t('pond.feedLocked'),
  };
  const canvasLabel = t('game.canvasLabel');
  const handlersRef = useRef({
    onPick,
    onFallback,
    resolveStationTitle,
    islandSeed,
    onSimulationEvents,
    feedLabel,
    canvasLabel,
    isInputBlocked,
    isDevelopment,
  });
  handlersRef.current = {
    onPick,
    onFallback,
    resolveStationTitle,
    islandSeed,
    onSimulationEvents,
    feedLabel,
    canvasLabel,
    isInputBlocked,
    isDevelopment,
  };

  // Keep the recovery callback stable across effect re-runs.
  const recoverRef = useRef<() => void>(() => {});
  recoverRef.current = () => {
    if (!handlersRef.current.isDevelopment) {
      return;
    }
    const now = performance.now();
    const recent = recoveryTimesRef.current.filter(
      (time) => now - time < SCENE_RECOVERY_WINDOW_MS,
    );
    if (recent.length >= SCENE_RECOVERY_LIMIT) {
      console.error(
        '[egg-tower] WebGL scene kept failing; showing the WebGL fallback.',
      );
      handlersRef.current.onFallback();
      return;
    }
    recent.push(now);
    recoveryTimesRef.current = recent;
    setGeneration((value) => value + 1);
  };

  // The scene is created once; station labels resolve through a ref so
  // translation updates don't tear down WebGL. `generation` is the deliberate
  // rebuild trigger: bumping it mounts a fresh canvas and WebGL context.
  // biome-ignore lint/correctness/useExhaustiveDependencies: generation is the rebuild trigger; keyboardTargetRef is stable
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    // A brand-new canvas per scene instance: remounts (Fast Refresh, HMR,
    // StrictMode) must not reuse a canvas whose WebGL context was released.
    const previousCanvas = container.querySelector('canvas');
    const hadCanvasFocus =
      previousCanvas instanceof HTMLCanvasElement &&
      document.activeElement === previousCanvas;
    const canvas = document.createElement('canvas');
    canvas.className =
      'block size-full touch-none outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', handlersRef.current.canvasLabel);
    const pauseEffect = createPauseEffect();
    container.replaceChildren(canvas, pauseEffect.canvas);

    let scene: SceneHandle | null = null;
    try {
      scene = createFarmScene(canvas, {
        islandSeed:
          handlersRef.current.islandSeed ?? stateRef.current.islandSeed,
        resolveStationTitle: (station) =>
          handlersRef.current.resolveStationTitle(station),
        resolvePondFeedLabel: () => handlersRef.current.feedLabel,
        isInputBlocked: () => handlersRef.current.isInputBlocked?.() === true,
        keyboardTarget: keyboardTargetRef?.current ?? canvas,
      });
    } catch {
      handlersRef.current.onFallback();
      return;
    }

    if (hadCanvasFocus) {
      focusGameCanvas(canvas);
    } else if (!previousCanvas) {
      focusGameCanvasIfIdle(canvas);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let isHidden = document.hidden;
    let isRecovering = false;
    let isPauseCaptured = false;

    const requestRecovery = () => {
      if (isRecovering) {
        return;
      }
      isRecovering = true;
      cancelAnimationFrame(rafId);
      recoverRef.current();
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (handlersRef.current.isDevelopment) {
        requestRecovery();
      }
    };
    const handleCanvasPointerDown = () => {
      focusGameCanvas(canvas);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('pointerdown', handleCanvasPointerDown);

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

    const runTick = (activeScene: SceneHandle | null, deltaSeconds: number) => {
      try {
        const next = activeScene?.tick({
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
      } catch (error) {
        if (!handlersRef.current.isDevelopment) {
          throw error;
        }
        console.error(
          '[egg-tower] Scene tick failed; rebuilding scene.',
          error,
        );
        requestRecovery();
      }
    };

    const pump = (now: number) => {
      rafId = requestAnimationFrame(pump);
      if (isHidden) {
        lastTime = now;
        return;
      }

      const realDelta = Math.min(
        Math.max((now - lastTime) / 1000, 0),
        clockConfig.maxStepSeconds,
      );
      lastTime = now;
      // Game over freezes the world: keep the last frame, stop the tick loop
      // and skip the pause pixelation.
      if (stateRef.current.gameOver) {
        return;
      }
      const clock = useClockControls.getState();
      if (selectIsPaused(clock)) {
        // Paused: freeze the simulation, snapshot the last frame once and
        // ramp the pixelation overlay on top of it.
        if (!isPauseCaptured) {
          isPauseCaptured = true;
          try {
            if (typeof scene?.renderFrame === 'function') {
              scene.renderFrame();
            }
          } catch {
            // Rendering a paused frame must never break the game loop.
          }
          if (scene && !scene.isContextLost()) {
            pauseEffect.capture(canvas, now);
          }
        } else {
          pauseEffect.tick(now);
        }
        return;
      }
      if (isPauseCaptured) {
        isPauseCaptured = false;
        // Resume: ramp the frozen snapshot back down to 1:1 while the live
        // simulation runs underneath, then hide the overlay.
        pauseEffect.release(now);
      }
      if (handlersRef.current.isDevelopment && scene?.isContextLost()) {
        requestRecovery();
        return;
      }
      runTick(scene, realDelta * clock.speed);
      if (pauseEffect.isActive()) {
        pauseEffect.tick(now);
      }
    };

    rafId = requestAnimationFrame(pump);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      pauseEffect.dispose();
      scene?.destroy();
    };
  }, [stateRef, movementRef, generation, keyboardTargetRef]);

  return <div ref={containerRef} className="size-full" />;
}
