'use client';

import { type RefObject, useEffect, useState } from 'react';
import { EGG_TOWER_CONFIG } from '#/config';

const frameConfig = EGG_TOWER_CONFIG.ui.frame;

export const MIN_FRAME_ASPECT = frameConfig.minAspect;
export const MAX_FRAME_ASPECT = frameConfig.maxAspect;
export const DEFAULT_FRAME_BOTTOM_MARGIN = frameConfig.bottomMargin;
export const MIN_FRAME_HEIGHT = frameConfig.minHeight;

export interface GameFrameSizeInput {
  containerWidth: number;
  viewportWidth: number;
  viewportHeight: number;
  /** Document-space offset of the frame within the writing area (px). */
  frameTop: number;
  bottomMargin?: number;
}

export interface GameFrameSize {
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Derives the game frame's dimensions from the clamped window aspect ratio,
 * constrained so the frame never exceeds the content container width or the
 * visible viewport height below its document offset. Returns null until
 * measurable so the caller can fall back to its responsive classes.
 */
export function computeGameFrameSize({
  containerWidth,
  viewportWidth,
  viewportHeight,
  frameTop,
  bottomMargin = DEFAULT_FRAME_BOTTOM_MARGIN,
}: GameFrameSizeInput): GameFrameSize | null {
  if (containerWidth <= 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return null;
  }

  const aspect = clamp(
    viewportWidth / viewportHeight,
    MIN_FRAME_ASPECT,
    MAX_FRAME_ASPECT,
  );
  const availableHeight = Math.max(
    MIN_FRAME_HEIGHT,
    viewportHeight - frameTop - bottomMargin,
  );
  const height = Math.min(availableHeight, containerWidth / aspect);
  return { width: height * aspect, height };
}

function sizesMatch(
  previous: GameFrameSize | null,
  next: GameFrameSize | null,
): boolean {
  if (previous === next) return true;
  if (!previous || !next) return false;
  return (
    Math.abs(previous.width - next.width) < 0.5 &&
    Math.abs(previous.height - next.height) < 0.5
  );
}

/**
 * Measures the frame wrapper and recomputes the clamped, container- and
 * viewport-constrained dimensions on container and window resizes. The frame
 * offset is measured in document space so scrolling does not trigger resizes.
 */
export function useGameFrameSize(
  containerRef: RefObject<HTMLElement | null>,
): GameFrameSize | null {
  const [size, setSize] = useState<GameFrameSize | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const measure = () => {
      const rect = container.getBoundingClientRect();
      const next = computeGameFrameSize({
        containerWidth: rect.width,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        frameTop: rect.top + window.scrollY,
      });
      setSize((previous) => (sizesMatch(previous, next) ? previous : next));
    };

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(container);
    window.addEventListener('resize', measure);
    measure();

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef]);

  return size;
}
