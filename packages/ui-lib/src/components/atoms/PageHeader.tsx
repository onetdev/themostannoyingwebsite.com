import { cn } from 'cn';
import type { PropsWithChildren, ReactNode } from 'react';
import { PageHeadline } from './PageHeadline';

type PageHeaderProps = PropsWithChildren<{
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  align?: 'start' | 'center';
  className?: string;
}>;

/**
 * Shared page-title block. Keeps the headline, description, and optional
 * actions on the same vertical rhythm across standard content pages.
 */
export function PageHeader({
  title,
  description,
  actions,
  align = 'start',
  className,
  children,
}: PageHeaderProps) {
  const isCentered = align === 'center';

  return (
    <header
      className={cn('mb-8', isCentered && 'text-center', className)}
      data-page-header=""
    >
      <PageHeadline
        className={cn('mb-0', description ? 'mb-3' : undefined)}
        actions={actions}
      >
        {title}
      </PageHeadline>
      {description && (
        <p
          className={cn(
            'text-muted-foreground max-w-3xl text-base leading-relaxed md:text-lg',
            isCentered && 'mx-auto',
          )}
        >
          {description}
        </p>
      )}
      {children}
    </header>
  );
}
