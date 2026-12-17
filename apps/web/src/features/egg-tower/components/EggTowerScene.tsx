'use client';

import { useEffect, useRef } from 'react';
import type { GameInput, GameState, Vec2 } from '../game';
import { createFarmScene, type SceneHandle } from '../render/scene';

export interface EggTowerSceneProps {
  stateRef: React.MutableRefObject<GameState>;
  movementRef: React.MutableRefObject<GameInput>;
  onPick: (point: Vec2) => void;
  onFallback: () => void;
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
}: EggTowerSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handlersRef = useRef({ onPick, onFallback });
  handlersRef.current = { onPick, onFallback };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }

    let scene: SceneHandle | null = null;
    try {
      scene = createFarmScene(canvas);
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
        aria-label="3D egg farm"
      />
    </div>
  );
}
