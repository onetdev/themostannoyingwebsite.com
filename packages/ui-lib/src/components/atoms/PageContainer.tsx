import { cn } from 'cn';
import type { ComponentPropsWithoutRef } from 'react';

export const PAGE_CONTAINER_WIDTHS = {
  narrow: 'max-w-page-narrow',
  reading: 'max-w-measure',
  standard: 'max-w-page-standard',
  document: 'max-w-document',
  wide: 'max-w-page-wide',
  fluid: 'max-w-none',
} as const;

export type PageContainerWidth = keyof typeof PAGE_CONTAINER_WIDTHS;

type PageContainerProps = ComponentPropsWithoutRef<'div'> & {
  /** Semantic outer width for the page family. */
  width: PageContainerWidth;
  /**
   * Applies the shared vertical page rhythm. Disable only when the parent
   * layout owns vertical positioning (e.g. vertically centered auth pages).
   */
  padded?: boolean;
};

/**
 * Centers a page within the shared horizontal gutter and applies the common
 * outer width and vertical rhythm. Free-form/novelty pages should not use this
 * container; normal content pages should select one of the semantic widths.
 */
export function PageContainer({
  children,
  width,
  padded = true,
  className,
  ...rest
}: PageContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full',
        PAGE_CONTAINER_WIDTHS[width],
        padded && 'py-6 md:py-8',
        className,
      )}
      data-page-container={width}
      {...rest}
    >
      {children}
    </div>
  );
}
