import { cn } from 'cn';

/**
 * Decorative triangle-wave rule.
 *
 * The wave is a `<pattern>` tiled in user units, so the tooth pitch stays
 * constant at every viewport width — a single stretched path would widen the
 * teeth on large screens. `overflow="visible"` lets each stroked segment cross
 * its tile boundary, which keeps the joins seamless instead of clipping half a
 * stroke at every 16px. Color comes from `currentColor`, so callers set it with
 * a text token (e.g. `text-border`).
 */
const WAVE_ID = 'landing-outro-triangle-wave';

export function TriangleWave({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={cn('block', className)}>
      <defs>
        <pattern
          id={WAVE_ID}
          width={16}
          height={8}
          patternUnits="userSpaceOnUse"
          overflow="visible"
        >
          <path
            d="M0 7 L8 1 L16 7"
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${WAVE_ID})`} />
    </svg>
  );
}
