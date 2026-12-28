'use client';

import { Icon } from '@maw/ui-lib';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslations } from '../i18n/use-translations';
import {
  createShowcaseScene,
  type ShowcaseRowId,
  type ShowcaseSceneHandle,
} from '../render/showcase/showcase';

interface ModelShowcaseProps {
  onClose: () => void;
}

const WHEEL_THRESHOLD = 24;

/**
 * Turntable showcase opened with the `YOUSPINMEROUND` command. Shows a
 * grid of model rows and level columns; three rows are visible at a time and
 * wheel, swipe or W/S scrolls between rows. Each model spins in place.
 */
export function ModelShowcase({ onClose }: ModelShowcaseProps) {
  const t = useTranslations();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ShowcaseSceneHandle | null>(null);
  const wheelAccumRef = useRef(0);
  const wheelLockRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const handlersRef = useRef({
    rowLabel: (row: ShowcaseRowId) => t(`showcase.labels.${row}` as const),
    columnLabel: (level: number) => t('showcase.level', { level }),
    objectLabel: t('showcase.objectColumn'),
  });
  handlersRef.current = {
    rowLabel: (row: ShowcaseRowId) => t(`showcase.labels.${row}` as const),
    columnLabel: (level: number) => t('showcase.level', { level }),
    objectLabel: t('showcase.objectColumn'),
  };
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const scroll = useCallback((rows: number) => {
    sceneRef.current?.scrollBy(rows);
  }, []);

  // React attaches wheel/touch listeners passively at the root, so a React
  // onWheel preventDefault cannot stop the page behind the modal from
  // scrolling. Register a non-passive native listener on the stage instead.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const now = performance.now();
      if (now < wheelLockRef.current) {
        return;
      }
      wheelAccumRef.current += event.deltaY;
      if (Math.abs(wheelAccumRef.current) >= WHEEL_THRESHOLD) {
        const direction = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        wheelLockRef.current = now + 180;
        scroll(direction);
      }
    };
    const onTouchMove = (event: TouchEvent) => {
      event.preventDefault();
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      container.removeEventListener('wheel', onWheel);
      container.removeEventListener('touchmove', onTouchMove);
    };
  }, [scroll]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }
    let scene: ShowcaseSceneHandle | null = null;
    try {
      scene = createShowcaseScene(canvas, {
        rowLabel: (row) => handlersRef.current.rowLabel(row),
        columnLabel: (level) => handlersRef.current.columnLabel(level),
        objectLabel: handlersRef.current.objectLabel,
      });
      sceneRef.current = scene;
    } catch {
      sceneRef.current = null;
    }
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
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      scene?.destroy();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') {
        event.preventDefault();
        event.stopImmediatePropagation();
        scroll(-1);
      } else if (key === 's' || key === 'arrowdown') {
        event.preventDefault();
        event.stopImmediatePropagation();
        scroll(1);
      }
    };
    // Capture phase so the showcase consumes W/S/arrows before the game's
    // movement and cheat listeners see them.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [scroll]);

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      const touch = event.touches[0];
      if (!touch) return;
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    },
    [],
  );

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      const touch = event.changedTouches[0];
      touchStartRef.current = null;
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dy) < 32 || Math.abs(dy) < Math.abs(dx)) {
        return;
      }
      scroll(dy < 0 ? 1 : -1);
    },
    [scroll],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="egg-tower-showcase-title"
        className="bg-card flex size-full max-h-[92vh] max-w-5xl flex-col overflow-hidden rounded-xl border shadow-xl"
        data-testid="egg-tower-showcase"
      >
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <h2
              id="egg-tower-showcase-title"
              className="text-base font-semibold"
            >
              {t('showcase.title')}
            </h2>
            <p className="text-muted-foreground text-xs">
              {t('showcase.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('showcase.close')}
            data-testid="egg-tower-showcase-close"
            className="text-muted-foreground hover:text-foreground flex size-8 items-center justify-center rounded-md border"
          >
            <Icon icon="close" aria-hidden className="size-4" />
          </button>
        </div>
        <div
          ref={containerRef}
          className="relative min-h-0 flex-1 touch-none overflow-hidden bg-[#d7e8ef] select-none"
          data-testid="egg-tower-showcase-stage"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <canvas
            ref={canvasRef}
            className="block size-full"
            role="img"
            aria-label={t('showcase.title')}
          />
        </div>
        <div className="text-muted-foreground flex items-center justify-center gap-2 border-t px-4 py-2 text-xs">
          <kbd className="bg-muted rounded px-1.5 py-0.5 font-sans">W</kbd>
          <kbd className="bg-muted rounded px-1.5 py-0.5 font-sans">S</kbd>
          <span>{t('showcase.scrollHint')}</span>
        </div>
      </div>
    </div>
  );
}
