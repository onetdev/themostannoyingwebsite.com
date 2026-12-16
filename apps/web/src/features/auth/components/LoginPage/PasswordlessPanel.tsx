'use client';

import { Button, Icon, Spinner } from '@maw/ui-lib';
import { cn } from 'cn';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  EXTRA_OAUTH_PROVIDERS,
  type OAuthProvider,
  type OAuthProviderId,
  PRIMARY_OAUTH_PROVIDERS,
} from '../../oauth-providers';

interface OAuthProviderButtonProps {
  provider: OAuthProvider;
  disabled: boolean;
  isConnecting: boolean;
  onSelect: (providerId: OAuthProviderId) => void;
}

function OAuthProviderButton({
  provider,
  disabled,
  isConnecting,
  onSelect,
}: OAuthProviderButtonProps) {
  const t = useTranslations();
  const providerName = t(provider.nameKey);
  const connectingLabel = t('auth.login.oauth.connecting', {
    provider: providerName,
  });

  return (
    <Button
      type="button"
      variant="outline"
      className={cn('gap-3', isConnecting ? 'justify-center' : 'justify-start')}
      disabled={disabled}
      aria-busy={isConnecting}
      aria-label={isConnecting ? connectingLabel : undefined}
      onClick={() => onSelect(provider.id)}
      data-track="auth:oauth-provider"
    >
      {isConnecting ? (
        <Spinner className="size-4" />
      ) : (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
              provider.badgeClassName,
            )}
          >
            {provider.monogram}
          </span>
          <span>{providerName}</span>
        </>
      )}
    </Button>
  );
}

interface PasswordlessPanelProps {
  connectingProvider: OAuthProviderId | null;
  onPasskeyClick: () => void;
  onProviderSelect: (providerId: OAuthProviderId) => void;
}

export function PasswordlessPanel({
  connectingProvider,
  onPasskeyClick,
  onProviderSelect,
}: PasswordlessPanelProps) {
  const t = useTranslations();
  const reduceMotion = useReducedMotion();
  const [showMore, setShowMore] = useState(false);

  const isConnecting = connectingProvider !== null;
  const moreOptionsLabel = showMore
    ? t('auth.login.oauth.fewer')
    : t('auth.login.oauth.more');

  return (
    <section
      aria-labelledby="passwordless-login-title"
      className="order-3 flex flex-col gap-5 lg:order-1 lg:pr-10"
      data-track-section="auth:login"
    >
      <div>
        <h2 id="passwordless-login-title" className="text-xl font-semibold">
          {t('auth.login.passwordlessTitle')}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {t('auth.login.passwordlessDescription')}
        </p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-auto w-full justify-start gap-4 rounded-xl p-4 text-left whitespace-normal"
        disabled={isConnecting}
        onClick={onPasskeyClick}
        data-track="auth:passkey-open"
      >
        <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
          <Icon icon="fingerprint" className="size-5" />
        </span>
        <span className="flex flex-col items-start gap-0.5">
          <span className="font-semibold">{t('auth.login.passkey.cta')}</span>
          <span className="text-muted-foreground text-xs font-normal">
            {t('auth.login.passkey.description')}
          </span>
        </span>
      </Button>

      <div className="flex items-center gap-3">
        <div className="bg-border h-px flex-1" aria-hidden="true" />
        <span className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
          {t('auth.login.oauth.separator')}
        </span>
        <div className="bg-border h-px flex-1" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {PRIMARY_OAUTH_PROVIDERS.map((provider) => (
          <OAuthProviderButton
            key={provider.id}
            provider={provider}
            disabled={isConnecting}
            isConnecting={connectingProvider === provider.id}
            onSelect={onProviderSelect}
          />
        ))}
      </div>

      <AnimatePresence initial={false}>
        {showMore && (
          <motion.div
            key="more-oauth-providers"
            id="more-oauth-providers"
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={reduceMotion ? undefined : { height: 'auto', opacity: 1 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-3">
              {EXTRA_OAUTH_PROVIDERS.map((provider) => (
                <OAuthProviderButton
                  key={provider.id}
                  provider={provider}
                  disabled={isConnecting}
                  isConnecting={connectingProvider === provider.id}
                  onSelect={onProviderSelect}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-muted-foreground self-center"
        aria-expanded={showMore}
        aria-controls="more-oauth-providers"
        onClick={() => setShowMore((value) => !value)}
        data-track="auth:oauth-more"
      >
        {moreOptionsLabel}
        <Icon
          icon={showMore ? 'chevronUp' : 'chevronDown'}
          className="size-3"
        />
      </Button>
    </section>
  );
}
