'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import {
  DAWN,
  DUSK,
  type GameState,
  getDayDisplay,
  getEffectiveTimeOfDay,
  isNight as isNightAt,
  NOON,
  type TimeOverride,
} from '../../game';

/**
 * Bottom-centre radial day-night wheel. A canvas-drawn ring with the sun/moon
 * and dawn/dusk markers rotating with `timeOfDay`, so the current time reads at
 * a glance. Redrawn only when the (rounded) time-of-day changes.
 */

const SIZE = 84;
const DPR_CAP = 2;

function drawWheel(
  ctx: CanvasRenderingContext2D,
  size: number,
  timeOfDay: number,
  isNight: boolean,
): void {
  const center = size / 2;
  const radius = center - 6;
  ctx.clearRect(0, 0, size, size);

  // Ring background: night/dusk/day arcs by angle (top = midnight).
  const segments: Array<{ from: number; to: number; color: string }> = [
    { from: DAWN, to: NOON, color: '#7cc4f2' },
    { from: NOON, to: DUSK, color: '#f2b35e' },
    { from: DUSK, to: 1, color: '#3a3f7a' },
    { from: 0, to: DAWN, color: '#232a55' },
  ];
  for (const segment of segments) {
    const start = -Math.PI / 2 + segment.from * Math.PI * 2;
    const end = -Math.PI / 2 + segment.to * Math.PI * 2;
    ctx.beginPath();
    ctx.strokeStyle = segment.color;
    ctx.lineWidth = 8;
    ctx.arc(center, center, radius, start, end);
    ctx.stroke();
  }

  // Marker at the current time-of-day.
  const markerAngle = -Math.PI / 2 + timeOfDay * Math.PI * 2;
  const markerX = center + Math.cos(markerAngle) * radius;
  const markerY = center + Math.sin(markerAngle) * radius;
  ctx.beginPath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = isNight ? '#1e2450' : '#ffffff';
  ctx.lineWidth = 2;
  ctx.arc(markerX, markerY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Centre disc with a sun or moon glyph.
  ctx.beginPath();
  ctx.fillStyle = isNight ? '#1e254f' : '#ffe9a8';
  ctx.arc(center, center, radius - 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isNight ? '#e8ecff' : '#f0a52b';
  ctx.font = `${Math.round(size * 0.22)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isNight ? '☾' : '☀', center, center + 1);
}

export interface HudDayWheelProps {
  state: GameState;
}

export function HudDayWheel({ state }: HudDayWheelProps) {
  const t = useTranslations('eggTower');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const override: TimeOverride = state.cheats.timeOverride;
  const timeOfDay = getEffectiveTimeOfDay(state, override);
  const nightNow = isNightAt(timeOfDay, override);
  const dayNumber = getDayDisplay(state.day);
  // Quantise so the effect does not re-run for every tiny time step.
  const roundedTime = Math.round(timeOfDay * 720) / 720;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    if (canvas.width !== SIZE * dpr || canvas.height !== SIZE * dpr) {
      canvas.width = SIZE * dpr;
      canvas.height = SIZE * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWheel(ctx, SIZE, roundedTime, nightNow);
  }, [roundedTime, nightNow]);

  return (
    <div
      className="pointer-events-none flex flex-col items-center"
      data-testid="egg-tower-day-wheel"
      title={t('hud.dayWheelTooltip', {
        day: dayNumber,
        time: formatClock(timeOfDay),
      })}
    >
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        style={{ width: SIZE, height: SIZE }}
        aria-hidden
      />
      <span className="text-muted-foreground text-[10px] tabular-nums">
        {formatClock(timeOfDay)}
      </span>
      <span className="sr-only">{t('hud.dayNumber', { day: dayNumber })}</span>
    </div>
  );
}

function formatClock(timeOfDay: number): string {
  const minutes = Math.round(timeOfDay * 24 * 60) % (24 * 60);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
