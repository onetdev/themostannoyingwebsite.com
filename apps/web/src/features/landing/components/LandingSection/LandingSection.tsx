import { cn } from 'cn';
import type { ReactNode } from 'react';

export interface LandingSectionProps {
  children: ReactNode;
  /** Telemetry section id, rendered as `data-track-section`. */
  trackSection: string;
  /** Optional impression label, rendered as `data-track-impression`. */
  trackImpression?: string;
  /** Test id for e2e locators. */
  testId: string;
  /** Whether the client store has rehydrated; exposed for E2E waits. */
  hydrated?: boolean;
  /** Anchor id, e.g. the experiment wall's `#experiments`. */
  id?: string;
  className?: string;
  /** Draw the shared bottom hairline that separates landing sections. */
  bordered?: boolean;
}

/**
 * The full-width band every landing section sits in. Sections that flow into
 * each other (such as the shorts shelf) opt out of the divider.
 */
export function LandingSection({
  children,
  trackSection,
  trackImpression,
  testId,
  hydrated = false,
  id,
  className,
  bordered = true,
}: LandingSectionProps) {
  return (
    <section
      id={id}
      className={cn(
        'col-span-1 py-8 lg:col-span-4 lg:py-10',
        bordered && 'border-border border-b',
        className,
      )}
      data-testid={testId}
      data-hydrated={hydrated ? 'true' : undefined}
      data-track-section={trackSection}
      data-track-impression={trackImpression}
    >
      {children}
    </section>
  );
}
