import { buttonVariants, Icon, type IconAliaseKey } from '@maw/ui-lib';
import type { ReactNode } from 'react';
import { Link } from '@/platform/react';

interface AuthLinkButtonProps {
  hrefFor: RouteAliasParams;
  icon: IconAliaseKey;
  children: ReactNode;
}

export function AuthLinkButton({
  hrefFor,
  icon,
  children,
}: AuthLinkButtonProps) {
  return (
    <Link
      hrefFor={hrefFor}
      prefetch={false}
      data-slot="button"
      className={buttonVariants({ variant: 'outline', size: 'sm' })}
    >
      <Icon icon={icon} aria-hidden="true" />
      {children}
    </Link>
  );
}
