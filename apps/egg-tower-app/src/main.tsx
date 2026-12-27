import '@maw/ui-lib/global.css';
import './app.css';

import { type EggTowerAchievementEvent, EggTowerGame } from '@maw/egg-tower';
import en from '@maw/egg-tower/i18n';
import { EggTowerScene } from '@maw/egg-tower/scene';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { IntlProvider } from 'use-intl';

function StandaloneEggTower() {
  const [enableSound, setEnableSound] = useState(true);

  function handleAchievement(event: EggTowerAchievementEvent) {
    console.info('[egg-tower] achievement', event);
  }

  return (
    <main className="mx-auto max-w-6xl p-4">
      <EggTowerGame
        sceneComponent={EggTowerScene}
        enableSound={enableSound}
        onEnableSoundChange={setEnableSound}
        onAchievement={handleAchievement}
      />
    </main>
  );
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing #root element');
}

createRoot(root).render(
  <StrictMode>
    <IntlProvider locale="en" messages={{ eggTower: en }}>
      <StandaloneEggTower />
    </IntlProvider>
  </StrictMode>,
);
