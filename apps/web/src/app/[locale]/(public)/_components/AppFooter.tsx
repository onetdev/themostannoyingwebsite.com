import { clsx } from 'cn';
import { getTranslations } from 'next-intl/server';
import type { ComponentProps } from 'react';
import { FOOTER_NAVIGATION_LINKS } from '@/app/navigation';
import { getAppConfigService } from '@/config/get-app-config-service';
import { HotkeysDialogTrigger } from '@/features/hotkeys/components';
import { Link } from '@/platform/react';
import { AppLanguageSwitcher } from './AppLanguageSwitcher';

export type AppFooterProps = {
  className: ComponentProps<'footer'>['className'];
};

export async function AppFooter({ className }: AppFooterProps) {
  const t = await getTranslations();
  const config = getAppConfigService().getAll();

  const links = FOOTER_NAVIGATION_LINKS.map((link) => ({
    id: link.id,
    href: link.hrefFor,
    label: t(link.labelKey),
  }));

  const socialLinks = [
    { label: t('common.social.twitter'), href: config.common.socialLinks.x },
    {
      label: t('common.social.facebook'),
      href: config.common.socialLinks.facebook,
    },
    {
      label: t('common.social.instagram'),
      href: config.common.socialLinks.instagram,
    },
    {
      label: t('common.social.tiktok'),
      href: config.common.socialLinks.tiktok,
    },
    {
      label: t('common.social.youtube'),
      href: config.common.socialLinks.youtube,
    },
  ];

  return (
    <footer
      id="footer"
      className={clsx(`border-border border-t print:hidden`, className)}
      data-track-section="navigation:footer"
    >
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-gutter py-5">
        {links.map((link) => (
          <Link
            key={link.id}
            hrefFor={link.href}
            className="text-xs hover:underline"
          >
            {link.label}
          </Link>
        ))}
        <HotkeysDialogTrigger />
        <div className="w-full sm:w-auto">
          <AppLanguageSwitcher
            className="h-8 w-full sm:w-40"
            section="navigation:footer"
          />
        </div>
      </div>

      <div
        className="border-border flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t px-gutter py-5"
        data-track-section="navigation:social"
      >
        {socialLinks.map((link) => (
          <Link
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs hover:underline"
          >
            {link.label}
          </Link>
        ))}
      </div>

      <div
        className="text-muted-foreground border-border border-t px-gutter py-5 text-center text-xs"
        data-track-section="navigation:legal"
      >
        <span>
          {t('common.app.copyright', { year: new Date().getFullYear() })}{' '}
          <Link href="https://onet.dev" className="hover:underline">
            Konrád Koller
          </Link>
        </span>
        {' — '}
        <span>
          {t.rich('common.app.recruiting', {
            linkTag: (chunks) => (
              <Link
                href={config.deploymentMeta.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
                className="hover:underline"
              >
                {chunks}
              </Link>
            ),
          })}
        </span>
        {' — '}
        <span>{t('common.app.aiDisclose')}</span>
        {' — '}
        <span>{t('common.app.dataStorageDisclaimer')}</span>
        {' — '}
        <span>{t('common.app.noWarranties')}</span>
      </div>
    </footer>
  );
}
