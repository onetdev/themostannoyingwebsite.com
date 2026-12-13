'use client';

import { Button } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';

import { Link } from '@/platform/i18n/navigation';
import { useUserGrantsStore } from '@/stores';

/**
 * Privacy notice for browser storage and analytics.
 *
 * This is intentionally a notice, not a consent gate: the site only stores
 * strictly necessary preferences, and analytics is cookieless. If
 * non-essential storage is added, replace this with a granular consent flow.
 */
export function CookieConsent() {
  const t = useTranslations();
  const completed = useUserGrantsStore((state) => state.reviewCompleted);
  const setReviewCompleted = useUserGrantsStore(
    (state) => state.setReviewCompleted,
  );

  const close = () => setReviewCompleted(true);

  return (
    !completed && (
      <div
        className="border-tertiary bg-card sticky -bottom-3 z-20 rounded-md border px-gutter py-3 shadow-md"
        data-track-section="common:cookie-consent"
      >
        <p>{t('common.app.cookieConsent')}</p>
        <div className="my-2 flex items-center justify-end gap-3">
          <Link
            href="/privacy-policy"
            passHref
            prefetch={false}
            data-track="cookie-consent:privacy-policy"
          >
            {t('common.navigation.privacyPolicy')}
          </Link>
          <Link
            href="/settings"
            passHref
            prefetch={false}
            data-track="cookie-consent:settings"
          >
            {t('common.navigation.settings')}
          </Link>
          <Button
            variant="outline"
            size="sm"
            type="button"
            data-track="cookie-consent:accept"
            onClick={close}
          >
            {t('common.action.ok')}
          </Button>
        </div>
      </div>
    )
  );
}
