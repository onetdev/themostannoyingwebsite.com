'use client';

import { AnimatePresence, motion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useEvent } from '@/platform/events/react/useEvent';
import { HotkeysScopeProvider } from '@/platform/keyboard';
import { SCREENSAVER_HOTKEY_SCOPE } from '@/platform/keyboard/scopes';
import { useExperimentPreferencesStore, useRuntimeStore } from '@/stores';
import { BouncingLogoScreensaver } from './BouncingLogoScreensaver';

// The maze screensaver carries `ogl` (~50 KB) and its WebGL setup. It only ever
// paints after the inactivity timer fires, so it must not be part of the
// initial payload.
const MazeScreensaver = dynamic(
  () => import('./MazeScreensaver').then((module) => module.MazeScreensaver),
  { ssr: false },
);

export function Screensaver() {
  const isEnabled = useExperimentPreferencesStore(
    (state) => state.flags.screensaver,
  );
  const { variant, timeoutSeconds } = useExperimentPreferencesStore(
    (state) => state.screensaver,
  );
  const lastEventAt = useRuntimeStore(
    (state) => state.userActivation.lastEventAt,
  );
  const isTouch = useRuntimeStore((state) => state.isTouch);
  const t = useTranslations();
  const [isActive, setActive] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);

  useEvent('screensaver:preview-requested', () => setIsPreviewing(true));

  useEffect(() => {
    if (!isEnabled || lastEventAt <= 0) {
      setActive(false);
      return;
    }

    const diff = Date.now() - lastEventAt;
    const timeoutMs = timeoutSeconds * 1000;

    if (diff >= timeoutMs) {
      setActive(true);
      return;
    }

    setActive(false);
    const timer = setTimeout(() => setActive(true), timeoutMs - diff);
    return () => clearTimeout(timer);
  }, [lastEventAt, timeoutSeconds, isEnabled]);

  const showScreensaver = isPreviewing || (isActive && isEnabled);

  const handleExit = () => {
    setIsPreviewing(false);
    if (isActive) {
      setActive(false);
    }
  };

  return (
    <AnimatePresence>
      {showScreensaver && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-1000 cursor-none overflow-hidden bg-black"
          data-testid="screensaver-overlay"
          data-preview={isPreviewing ? 'true' : undefined}
          onClick={handleExit}
        >
          <HotkeysScopeProvider scope={SCREENSAVER_HOTKEY_SCOPE} exclusive>
            {variant === 'maze' ? (
              <MazeScreensaver />
            ) : (
              <BouncingLogoScreensaver />
            )}

            <div className="absolute bottom-10 left-0 z-1010 w-full text-center">
              <span className="pointer-events-none text-xs tracking-widest text-white/50 uppercase select-none">
                {isTouch
                  ? t('disruptions.screensaver.exitTap')
                  : t('disruptions.screensaver.exitClick')}
              </span>
            </div>
          </HotkeysScopeProvider>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
