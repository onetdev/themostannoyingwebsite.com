'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import type {
  GameInput,
  GameState,
  ProductId,
  SimulationEvent,
  Vec2,
} from '../game';
import type { OrderProductLabel } from '../render/customers';
import {
  createFarmScene,
  type SceneHandle,
  type StationTitleResolver,
} from '../render/scene';

export interface EggTowerSceneProps {
  stateRef: React.MutableRefObject<GameState>;
  movementRef: React.MutableRefObject<GameInput>;
  onPick: (point: Vec2) => void;
  onFallback: () => void;
  resolveStationTitle?: StationTitleResolver;
  resolveProductLabel?: OrderProductLabel;
  /** Receives the simulation events and resulting state for each tick. */
  onSimulationEvents?: (
    events: readonly SimulationEvent[],
    next: GameState,
  ) => void;
}

const MAX_FRAME_TIME = 0.1;

/**
 * Owns the WebGL canvas and the game clock. The simulation lives in the game
 * module; this component only pumps it, renders the snapshot and keeps a
 * one-frame-per-tick relationship between the HUD and the 3D scene.
 */
export function EggTowerScene({
  stateRef,
  movementRef,
  onPick,
  onFallback,
  resolveStationTitle,
  resolveProductLabel,
  onSimulationEvents,
}: EggTowerSceneProps) {
  const t = useTranslations('eggTower');
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handlersRef = useRef({
    onPick,
    onFallback,
    resolveStationTitle,
    resolveProductLabel,
    onSimulationEvents,
    lockedLabel: t('station.locked'),
  });
  handlersRef.current = {
    onPick,
    onFallback,
    resolveStationTitle,
    resolveProductLabel,
    onSimulationEvents,
    lockedLabel: t('station.locked'),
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
        resolveStationTitle: (station) =>
          handlersRef.current.resolveStationTitle?.(station) ?? {
            title: station.id,
            lockedLabel: handlersRef.current.lockedLabel,
          },
        resolveProductLabel: (product: ProductId) =>
          handlersRef.current.resolveProductLabel?.(product) ?? product,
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

    // OGL writes inline pixel sizes onto the canvas, so measure the wrapper
    // instead of the canvas itself to avoid locking the canvas to 1x1.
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

      const deltaSeconds = Math.min(
        Math.max((now - lastTime) / 1000, 0),
        MAX_FRAME_TIME,
      );
      lastTime = now;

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
