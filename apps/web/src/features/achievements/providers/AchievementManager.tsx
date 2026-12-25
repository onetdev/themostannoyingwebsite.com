'use client';

import { useCallback } from 'react';
import { emit } from '@/platform/events/event-bus';
import { useEvent } from '@/platform/react';
import { AchievementToastManager } from '../components/AchievementToastManager';
import { useAchievementBankService } from '../hooks';
import { useAchievementsStore } from '../stores';

export const AchievementManager = () => {
  const { incrementAchievementProgress, completeAchievement } =
    useAchievementsStore();
  const achievementBank = useAchievementBankService();

  const handleProgression = useCallback(
    (achievementId: string, amount = 1) => {
      const definition = achievementBank.getAchievementById(achievementId);
      if (!definition?.targetProgress) {
        return;
      }

      const result = incrementAchievementProgress(
        achievementId,
        amount,
        definition.targetProgress,
      );

      if (result.newlyAchieved) {
        emit('achievement:unlocked', { achievementId });
      } else {
        emit('achievement:progress-updated', {
          achievementId,
          progress: result.progress,
          lastNotifiedAt: result.lastNotifiedAt,
        });
      }
    },
    [incrementAchievementProgress, achievementBank],
  );

  const handleSingleUnlock = useCallback(
    (achievementId: string) => {
      const newlyAchieved = completeAchievement(achievementId);
      if (!newlyAchieved) {
        return;
      }

      emit('achievement:unlocked', { achievementId });
    },
    [completeAchievement],
  );

  useEvent('screensaver:maze:stepped', (event) => {
    handleProgression('maze-explorer');

    if (event.passedSpecialCell) {
      handleSingleUnlock('maze-special-cell');
    }
  });

  useEvent('screensaver:bouncy-logo:bounced', (event) => {
    handleProgression('bouncing-logo-fanatic');

    if (event.isPerfectCorner) {
      handleSingleUnlock('bouncing-logo-corner-hit');
    }
  });

  useEvent('subscription:package-selected', () =>
    handleSingleUnlock('first-package-selection'),
  );

  useEvent('global-search:query', () => handleSingleUnlock('first-search'));

  useEvent('context-menu:triggered', () => {
    handleProgression('right-click-rebel');
  });

  useEvent('global-text:copied', () => {
    handleProgression('copy-paste-criminal');
  });

  useEvent('exit-prompt:shown', () => handleSingleUnlock('escape-artist'));

  useEvent('dead-pixel:clicked', ({ isRainbow }) => {
    handleSingleUnlock('dead-pixel-hunter');
    if (isRainbow) {
      handleSingleUnlock('rainbow-hunter');
    }
  });

  useEvent('possessed-cursor:caught', () => {
    handleSingleUnlock('possessed-cursor-caught');
  });

  useEvent('route:visit', ({ route }) => {
    handleSingleUnlock('first-visit');
    if (route === 'virgin') {
      handleSingleUnlock('virgin-mojito');
    }
  });

  useEvent('wof:spin-completed', () =>
    handleSingleUnlock('wheel-of-fortune-spin'),
  );

  useEvent('support:bot-message-received', () => {
    handleProgression('love-letter-from-medic');
  });

  useEvent('admin-auth:login', () => handleSingleUnlock('admin-login'));

  useEvent('egg-tower:achievement', (event) => {
    switch (event.kind) {
      case 'loan-paid':
        handleSingleUnlock('egg-tower-loan-paid');
        break;
      case 'datacenter-complete':
        handleSingleUnlock('egg-tower-datacenter-complete');
        break;
      case 'full-crew':
        handleSingleUnlock('egg-tower-full-crew');
        break;
      case 'eggs-sold':
        handleProgression('egg-tower-egg-magnate', event.amount);
        break;
      case 'customers-served':
        handleProgression('egg-tower-people-pleaser', event.amount);
        break;
    }
  });

  return <AchievementToastManager />;
};
