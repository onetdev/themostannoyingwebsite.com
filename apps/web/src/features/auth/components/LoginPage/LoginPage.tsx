'use client';

import { PageHeadline } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useNavigationProvider } from '@/platform/react';
import { useLoginForm } from '../../hooks';
import { LoginForm } from './LoginForm';
import { PasskeyPromptDialog } from './PasskeyPromptDialog';
import { PasswordlessPanel } from './PasswordlessPanel';

export function LoginPage() {
  const t = useTranslations();
  const { replace } = useNavigationProvider();
  const form = useLoginForm({
    onSuccess: () => replace('user.profile'),
  });
  const [isPasskeyPromptOpen, setIsPasskeyPromptOpen] = useState(false);

  const openPasskeyPrompt = useCallback(() => {
    setIsPasskeyPromptOpen(true);
  }, []);

  return (
    <div data-track-section="auth:login">
      <PageHeadline>{t('common.navigation.login')}</PageHeadline>

      <div className="border-border bg-card/50 rounded-2xl border p-5 shadow-sm sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] lg:gap-0">
          <LoginForm form={form} />
          <div
            className="bg-border order-2 h-px w-full lg:h-full lg:w-px"
            aria-hidden="true"
          />
          <PasswordlessPanel
            connectingProvider={form.connectingProvider}
            onPasskeyClick={openPasskeyPrompt}
            onProviderSelect={form.handleProviderSelect}
          />
        </div>
      </div>

      <PasskeyPromptDialog
        open={isPasskeyPromptOpen}
        onOpenChange={setIsPasskeyPromptOpen}
      />
    </div>
  );
}
