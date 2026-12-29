'use client';

import type { ReactNode } from 'react';
import { clockConfig } from '#/config';
import {
  type GameState,
  getDayDisplay,
  getEffectiveTimeOfDay,
  isNight as isNightAt,
  type TimeOverride,
} from '#/game';
import { useTranslations } from '#/i18n/use-translations';

/**
 * Bottom-centre day-night wheel, drawn as an inline SVG: a fixed upper-half
 * window over a 24 h dial that rotates via CSS transform. The flat edge of the
 * half circle sits flush on the bottom edge of the game frame. No canvas, no
 * per-frame redraw — the HUD re-renders at ~8 Hz and the CSS transition glides
 * between angles.
 */

const SIZE = 84;
const CENTER = SIZE / 2;
/** Only the upper half of the dial is visible; the SVG crops at the diameter. */
const HEIGHT = CENTER;
const RADIUS = 34;
const RIM_WIDTH = 8;

/** Local angle (SVG degrees, 0 = +X) for a normalized time on the dial. */
function dialAngle(timeOfDay: number): number {
  // Dial local frame: noon (0.5) at the top (-90°), time advancing clockwise.
  return -90 + (timeOfDay - 0.5) * 360;
}

/**
 * CSS rotation (degrees) to place the current time at the top pointer. Noon =>
 * 0°, dusk => -90°, midnight => 180°, dawn => +90°.
 */
export function getWheelAngleDegrees(timeOfDay: number): number {
  return (0.5 - timeOfDay) * 360;
}

function polar(radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + Math.cos(rad) * radius,
    y: CENTER + Math.sin(rad) * radius,
  };
}

function arcStroke(fromTime: number, toTime: number, color: string): ReactNode {
  const start = polar(RADIUS, dialAngle(fromTime));
  const end = polar(RADIUS, dialAngle(toTime));
  const largeArc = Math.abs(toTime - fromTime) > 0.5 ? 1 : 0;
  return (
    <path
      key={color}
      d={`M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y}`}
      fill="none"
      stroke={color}
      strokeWidth={RIM_WIDTH}
      strokeLinecap="butt"
    />
  );
}

const SEGMENTS: readonly [number, number, string][] = [
  [clockConfig.phases.dawn, clockConfig.phases.noon, '#7cc4f2'],
  [clockConfig.phases.noon, clockConfig.phases.dusk, '#f2b35e'],
  [clockConfig.phases.dusk, 1, '#3a3f7a'],
  [0, clockConfig.phases.dawn, '#232a55'],
];

export interface HudDayWheelProps {
  state: GameState;
}

export function HudDayWheel({ state }: HudDayWheelProps) {
  const t = useTranslations();
  const override: TimeOverride = state.cheats.timeOverride;
  const timeOfDay = getEffectiveTimeOfDay(state, override);
  const nightNow = isNightAt(timeOfDay, override);
  const dayNumber = getDayDisplay(state.day);
  const angle = getWheelAngleDegrees(timeOfDay);
  const sunPos = polar(RADIUS - 17, dialAngle(clockConfig.phases.noon));
  const moonPos = polar(RADIUS - 17, dialAngle(0));
  const pointer = polar(RADIUS + 5, -90);
  // Semicircular backing: the visible upper half of the dial.
  const windowRadius = RADIUS + 4;
  const windowLeft = CENTER - windowRadius;
  const windowRight = CENTER + windowRadius;

  return (
    <div
      className="pointer-events-none flex flex-col items-center"
      data-testid="egg-tower-day-wheel"
      title={t('hud.dayWheelTooltip', {
        day: dayNumber,
        time: formatClock(timeOfDay),
      })}
    >
      <svg
        width={SIZE}
        height={HEIGHT}
        viewBox={`0 0 ${SIZE} ${HEIGHT}`}
        aria-hidden
      >
        <defs>
          <clipPath id="egg-wheel-window">
            <path
              d={`M ${windowLeft} ${CENTER} A ${windowRadius} ${windowRadius} 0 0 1 ${windowRight} ${CENTER} Z`}
            />
          </clipPath>
        </defs>
        {/* Semicircular backing so the window reads as a solid dial. */}
        <path
          d={`M ${CENTER - RADIUS} ${CENTER} A ${RADIUS} ${RADIUS} 0 0 1 ${CENTER + RADIUS} ${CENTER} Z`}
          fill="#141a33"
        />
        <g clipPath="url(#egg-wheel-window)">
          <g
            style={{
              transform: `rotate(${angle}deg)`,
              transformOrigin: `${CENTER}px ${CENTER}px`,
              transformBox: 'view-box',
              transition: 'transform 140ms linear',
            }}
          >
            {SEGMENTS.map(([from, to, color]) => arcStroke(from, to, color))}
            {/* Centre hub. */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS - RIM_WIDTH - 6}
              fill={nightNow ? '#1e254f' : '#ffe9a8'}
            />
            {/* Sun and moon ride the dial, kept upright against the rotation. */}
            <g
              transform={`rotate(${-angle} ${sunPos.x} ${sunPos.y})`}
              fill={nightNow ? '#e8ecff' : '#f0a52b'}
              fontSize={16}
              textAnchor="middle"
              dominantBaseline="central"
            >
              <text x={sunPos.x} y={sunPos.y}>
                ☀
              </text>
            </g>
            <g
              transform={`rotate(${-angle} ${moonPos.x} ${moonPos.y})`}
              fill="#e8ecff"
              fontSize={15}
              textAnchor="middle"
              dominantBaseline="central"
            >
              <text x={moonPos.x} y={moonPos.y}>
                ☾
              </text>
            </g>
          </g>
        </g>
        {/* Fixed top pointer outside the window. */}
        <path
          d={`M ${pointer.x} ${pointer.y + 5} L ${pointer.x - 4} ${pointer.y - 2} L ${pointer.x + 4} ${pointer.y - 2} Z`}
          fill="#ffffff"
          stroke="#1e2450"
          strokeWidth={1}
        />
      </svg>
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
