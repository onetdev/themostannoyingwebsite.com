'use client';

import {
  Icon,
  Separator,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import {
  isNavigationItemActive,
  type NavItem,
  PERSONAL_NAVIGATION_LINKS,
  SITE_NAVIGATION_FLAT_LINKS,
} from '@/app/navigation';
import { Link } from '@/platform/react';
import { track } from '@/platform/telemetry';
import type { RouteAlias } from '@/schemas';
import { useRuntimeStore } from '@/stores';
import { AppLanguageSwitcher } from '../AppLanguageSwitcher';

export type AppNavigationMobileProps = {
  activeItem?: RouteAlias;
};

export function AppNavigationMobile({ activeItem }: AppNavigationMobileProps) {
  const t = useTranslations();
  const { showShareModal } = useRuntimeStore();

  const navigationTree: { titleKey: AppTranslationKey; items: NavItem[] }[] =
    useMemo(() => {
      return [
        {
          titleKey: 'common.navigation.home',
          items: SITE_NAVIGATION_FLAT_LINKS,
        },
        {
          titleKey: 'common.navigation.personal',
          items: PERSONAL_NAVIGATION_LINKS,
        },
      ];
    }, []);

  const onClick = (item: NavItem) => {
    if (item.id === 'global-share') {
      track('ui.share', {
        channel: 'modal',
        surface: 'navigation:mobile-menu',
      });
      showShareModal();
      return false;
    }

    return true;
  };

  return (
    <Sheet>
      <SheetTrigger
        className="hover:bg-accent flex size-9 items-center justify-center rounded-md transition-colors md:hidden"
        aria-label={t('common.app.toggleMenu')}
        data-track="navigation:menu-toggle"
        data-track-section="navigation:mobile-menu"
      >
        <Icon icon="menu" />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[280px] gap-0 overflow-y-auto"
        data-track-section="navigation:mobile-menu"
      >
        <SheetHeader className="flex flex-row items-center justify-between pr-4 text-left">
          <SheetTitle className="pl-3 text-lg font-bold tracking-tighter">
            {t.rich('common.app.logoShort', {
              the: (chunks) => <i className="font-light">{chunks}</i>,
              most: (chunks) => <span className="text-primary">{chunks}</span>,
            })}
          </SheetTitle>
        </SheetHeader>
        <Separator />
        <div className="px-5 py-2">
          <AppLanguageSwitcher
            className="w-full"
            key="language-switcher-mobile"
            section="navigation:mobile-menu"
          />
        </div>
        {navigationTree.map(({ titleKey, items }) => (
          <div key={titleKey}>
            <Separator />
            <div className="flex flex-col gap-1 p-4">
              <div className="text-muted-foreground mb-2 px-3 text-xs font-semibold tracking-wider uppercase">
                {t(titleKey)}
              </div>
              {items.map((item) => {
                const active = isNavigationItemActive(item, activeItem);

                return (
                  <Link
                    key={item.id}
                    hrefFor={item.hrefFor}
                    onClick={() => onClick(item)}
                    data-active={active}
                    aria-current={active ? 'page' : undefined}
                    className="link-as-inherit flex items-center px-3 py-2 text-sm transition-colors data-[active=true]:font-semibold"
                  >
                    {item.icon && (
                      <Icon icon={item.icon} className="text-primary mr-2" />
                    )}
                    {t(item.labelKey)}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        <Separator className="mb-4" />
        <SheetFooter>
          <p className="text-muted-foreground px-3 text-xs italic">
            {t('common.app.description')}
          </p>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
