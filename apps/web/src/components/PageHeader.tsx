import { PageHeader as BasePageHeader } from '@maw/ui-lib';
import type { ComponentProps, ReactNode } from 'react';
import { ShareButton } from '@/platform/share/components';
import type { TelemetrySection } from '@/platform/telemetry';

export type PageHeaderProps = Omit<
  ComponentProps<typeof BasePageHeader>,
  'actions'
> & {
  /** Share surface rendered as the standard header share action. */
  share?: TelemetrySection;
  actions?: ReactNode;
};

/**
 * App-level page header that wires the shared telemetry-aware share action
 * into the generic ui-lib header.
 */
export function PageHeader({ share, actions, ...props }: PageHeaderProps) {
  const hasActions = actions !== undefined || share !== undefined;
  const headerActions = hasActions ? (
    <>
      {actions}
      {share ? <ShareButton section={share} /> : null}
    </>
  ) : undefined;

  return <BasePageHeader {...props} actions={headerActions} />;
}
