import { PageContainer, type PageContainerWidth } from '@maw/ui-lib';
import { clsx } from 'cn';
import type { ComponentProps, PropsWithChildren } from 'react';
import { ReportRouteVisit } from '@/platform/events/react/ReportRouteVisit';
import type { RouteAlias } from '@/schemas';
import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';

type PageLayoutProps = PropsWithChildren<
  {
    /**
     * Route value used for broadcasting navigation evenets and identifying item
     */
    route?: RouteAlias;
    /**
     * Override value for menu item highlight. By default navigation uses
     * the value of route.
     *
     * This can come really handy when you want to highlight hierarchical parent
     * or sibling of the current route in the navigatiuon.
     */
    navigationHighlightRoute?: RouteAlias;
    autoPadding?: boolean;
    /**
     * Semantic content width. Omit for free-form pages that intentionally own
     * their full-width layout (home, games, novelty/funnel pages).
     */
    width?: PageContainerWidth;
    /**
     * Centers short content between the header and footer. Taller content
     * naturally top-aligns and scrolls instead of clipping.
     */
    verticalAlign?: 'start' | 'center';
    /**
     * Keeps the floating header pinned to the top of the viewport. Set to
     * false for immersive pages (for example full-frame games) where chrome
     * should scroll away with the page.
     */
    stickyHeader?: boolean;
  } & Pick<ComponentProps<'main'>, 'role' | 'className'>
>;

export function PageLayout({
  children,
  route,
  navigationHighlightRoute,
  autoPadding = true,
  width,
  verticalAlign = 'start',
  stickyHeader = true,
  className,
  ...rest
}: PageLayoutProps) {
  const localClassName = autoPadding ? `px-1` : '';
  const isVerticallyCentered = verticalAlign === 'center';
  const centeredContentClassName = isVerticallyCentered
    ? 'my-auto py-8'
    : undefined;
  const content = width ? (
    <PageContainer
      width={width}
      padded={!isVerticallyCentered}
      className={centeredContentClassName}
    >
      {children}
    </PageContainer>
  ) : isVerticallyCentered ? (
    <div className={centeredContentClassName}>{children}</div>
  ) : (
    children
  );

  return (
    <>
      {route && <ReportRouteVisit route={route} />}
      <AppHeader
        activeItem={navigationHighlightRoute ?? route}
        sticky={stickyHeader}
        className="mb-4"
      />
      <main
        className={clsx(
          className,
          localClassName,
          'mx-gutter flex-1',
          isVerticallyCentered && 'flex flex-col',
        )}
        {...rest}
        // Every telemetry envelope on the page inherits the alias, so route
        // identity does not depend on each surface reporting it separately.
        data-route-alias={route}
      >
        {content}
      </main>
      <AppFooter className="mt-12" />
    </>
  );
}
