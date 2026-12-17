'use client';

import { Badge, Button, Card, CardContent, Icon, Progress } from '@maw/ui-lib';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTOMATION_DEFINITIONS,
  AUTOMATION_ORDER,
  type AutomationId,
  buyUpgrade,
  canUnlockAutomation,
  clearSavedState,
  createInitialState,
  EGG_TOWER_MAX_UPGRADE_LEVEL,
  type GameInput,
  type GameState,
  getAutomationRequirementProgress,
  getDerivedStats,
  getUpgradeCost,
  loadSavedState,
  saveState,
  setWorkerTarget,
  UPGRADE_ORDER,
  type UpgradeId,
  unlockAutomation,
  type Vec2,
} from '../game';

const EggTowerScene = dynamic(
  () => import('./EggTowerScene').then((module) => module.EggTowerScene),
  { ssr: false },
);

const HUD_UPDATE_INTERVAL_MS = 120;
const SAVE_INTERVAL_MS = 5000;
const KEY_TO_DIRECTION: Record<string, { x: number; z: number }> = {
  w: { x: 0, z: -1 },
  arrowup: { x: 0, z: -1 },
  s: { x: 0, z: 1 },
  arrowdown: { x: 0, z: 1 },
  a: { x: -1, z: 0 },
  arrowleft: { x: -1, z: 0 },
  d: { x: 1, z: 0 },
  arrowright: { x: 1, z: 0 },
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

export function EggTowerGame() {
  const t = useTranslations('eggTower');
  const tCommon = useTranslations('common');
  const stateRef = useRef<GameState>(createInitialState());
  const movementRef = useRef<GameInput>({ move: { x: 0, z: 0 } });
  const keysRef = useRef(new Set<string>());
  const [hudState, setHudState] = useState<GameState>(() =>
    createInitialState(),
  );
  const [isWebglFallback, setIsWebglFallback] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [isUpgradesOpen, setIsUpgradesOpen] = useState(true);

  const syncHud = useCallback((state: GameState) => {
    setHudState(state);
  }, []);

  // Restore a saved farm once on mount.
  useEffect(() => {
    const loaded = loadSavedState();
    stateRef.current = loaded;
    setHudState(loaded);
  }, []);

  // Keyboard movement.
  useEffect(() => {
    const updateMovement = () => {
      let x = 0;
      let z = 0;
      for (const key of keysRef.current) {
        const direction = KEY_TO_DIRECTION[key];
        if (direction) {
          x += direction.x;
          z += direction.z;
        }
      }
      movementRef.current = { move: { x, z } };
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isEditableTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (!KEY_TO_DIRECTION[key]) {
        return;
      }
      event.preventDefault();
      keysRef.current.add(key);
      if (stateRef.current.worker.target) {
        stateRef.current = {
          ...stateRef.current,
          worker: { ...stateRef.current.worker, target: null },
        };
      }
      updateMovement();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (keysRef.current.delete(event.key.toLowerCase())) {
        updateMovement();
      }
    };

    const onBlur = () => {
      keysRef.current.clear();
      updateMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Poll the simulation for HUD updates and periodically persist progress.
  useEffect(() => {
    let lastSaved = performance.now();
    const timer = window.setInterval(() => {
      setHudState(stateRef.current);
      const now = performance.now();
      if (now - lastSaved >= SAVE_INTERVAL_MS) {
        lastSaved = now;
        saveState(stateRef.current);
      }
    }, HUD_UPDATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      saveState(stateRef.current);
    };
  }, []);

  const handlePick = useCallback((point: Vec2) => {
    stateRef.current = setWorkerTarget(stateRef.current, point);
  }, []);

  const handleFallback = useCallback(() => {
    setIsWebglFallback(true);
  }, []);

  const handleUpgrade = useCallback(
    (id: UpgradeId) => {
      const before = stateRef.current;
      const next = buyUpgrade(before, id);
      if (next === before) {
        return;
      }
      stateRef.current = next;
      syncHud(next);
      const name = t(`upgrades.${id}.label` as const);
      setAnnouncement(
        t('announcements.upgradeBought', { name, level: next.upgrades[id] }),
      );
      saveState(next);
    },
    [syncHud, t],
  );

  const handleUnlockAutomation = useCallback(
    (id: AutomationId) => {
      const before = stateRef.current;
      const next = unlockAutomation(before, id);
      if (next === before) {
        return;
      }
      stateRef.current = next;
      syncHud(next);
      setAnnouncement(
        t('announcements.automationUnlocked', {
          name: t(`automation.${id}.label` as const),
        }),
      );
      saveState(next);
    },
    [syncHud, t],
  );

  const handleReset = useCallback(() => {
    clearSavedState();
    const fresh = createInitialState();
    stateRef.current = fresh;
    movementRef.current = { move: { x: 0, z: 0 } };
    syncHud(fresh);
    setIsResetDialogOpen(false);
    setAnnouncement(t('announcements.farmReset'));
  }, [syncHud, t]);

  const derived = useMemo(
    () => getDerivedStats(hudState.upgrades),
    [hudState.upgrades],
  );
  const carried = hudState.worker.carriedRaw + hudState.worker.carriedCooked;
  const customer = hudState.market.customer;

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="egg-tower-game"
      data-track-section="games:egg-tower"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-3">
          <div className="bg-card relative aspect-[4/3] w-full overflow-hidden rounded-xl border shadow-sm">
            {isWebglFallback ? (
              <div
                className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center"
                role="alert"
                data-testid="egg-tower-fallback"
              >
                <Icon icon="alertTriangle" className="size-8" />
                <p className="text-muted-foreground max-w-sm text-sm">
                  {t('game.fallback')}
                </p>
              </div>
            ) : (
              <div className="absolute inset-0">
                <EggTowerScene
                  stateRef={stateRef}
                  movementRef={movementRef}
                  onPick={handlePick}
                  onFallback={handleFallback}
                />
              </div>
            )}

            {!isWebglFallback && (
              <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
                <div className="bg-background/80 flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
                  <Icon icon="coins" aria-hidden />
                  <span className="font-semibold" data-testid="egg-tower-coins">
                    {hudState.coins}
                  </span>
                  <span className="text-muted-foreground">
                    {t('hud.coins')}
                  </span>
                </div>
                <div className="bg-background/80 rounded-lg px-3 py-1.5 text-sm shadow-sm backdrop-blur-sm">
                  {t('hud.carrying', {
                    count: carried,
                    capacity: derived.capacity,
                  })}
                </div>
              </div>
            )}

            {!isWebglFallback && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
                <div className="bg-background/80 flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm">
                  <span>
                    {t('hud.rawEggs')}: {hudState.worker.carriedRaw}
                  </span>
                  <span>
                    {t('hud.cookedEggs')}: {hudState.worker.carriedCooked}
                  </span>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {customer.waiting
                    ? t('hud.customer', { remaining: customer.remaining })
                    : t('hud.noCustomer')}
                </Badge>
              </div>
            )}
          </div>

          <p
            className="text-muted-foreground text-xs"
            data-testid="egg-tower-controls"
          >
            {t('game.controls')}
          </p>
          <div
            aria-live="polite"
            className="sr-only"
            data-testid="egg-tower-announcement"
          >
            {announcement}
          </div>
        </div>

        <aside className="flex flex-col gap-3">
          <Card className="gap-4 py-4">
            <CardContent className="flex flex-col gap-3 px-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t('upgrades.title')}</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsUpgradesOpen((open) => !open)}
                  aria-expanded={isUpgradesOpen}
                >
                  {isUpgradesOpen ? t('upgrades.hide') : t('upgrades.show')}
                </Button>
              </div>
              {isUpgradesOpen ? (
                <div className="flex flex-col gap-3">
                  {UPGRADE_ORDER.map((id) => {
                    const level = hudState.upgrades[id];
                    const isMaxed = level >= EGG_TOWER_MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCost(id, level);
                    const canAfford = hudState.coins >= cost && !isMaxed;
                    return (
                      <div
                        key={id}
                        className="border-border flex flex-col gap-1.5 rounded-lg border p-3"
                        data-testid={`egg-tower-upgrade-${id}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">
                            {t(`upgrades.${id}.label` as const)}
                          </span>
                          <Badge variant="outline">
                            {t('upgrades.level', { level })}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground text-xs">
                          {t(`upgrades.${id}.description` as const)}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant={canAfford ? 'default' : 'outline'}
                          disabled={!canAfford}
                          onClick={() => handleUpgrade(id)}
                          data-testid={`egg-tower-buy-${id}`}
                        >
                          {isMaxed
                            ? t('upgrades.maxed')
                            : t('upgrades.buyFor', { cost })}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card className="gap-4 py-4">
            <CardContent className="flex flex-col gap-3 px-4">
              <h2 className="text-sm font-semibold">{t('automation.title')}</h2>
              <div className="flex flex-col gap-3">
                {AUTOMATION_ORDER.map((id) => {
                  const unlocked = hudState.automation[id];
                  const definition = AUTOMATION_DEFINITIONS[id];
                  const requirement = getAutomationRequirementProgress(
                    hudState.stats,
                    id,
                  );
                  const canUnlock = canUnlockAutomation(hudState, id);
                  const isLocked = !unlocked && !canUnlock;
                  return (
                    <div
                      key={id}
                      className="border-border flex flex-col gap-1.5 rounded-lg border p-3"
                      data-testid={`egg-tower-automation-${id}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                          {t(`automation.${id}.label` as const)}
                        </span>
                        <Badge variant={unlocked ? 'default' : 'outline'}>
                          {unlocked
                            ? t('automation.active')
                            : isLocked
                              ? t('automation.locked')
                              : t('automation.unlockFor', {
                                  cost: definition.cost,
                                })}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {t(`automation.${id}.description` as const)}
                      </p>
                      {!unlocked ? (
                        <>
                          <Progress
                            value={Math.min(
                              requirement.current,
                              requirement.target,
                            )}
                            max={requirement.target}
                            aria-label={t('automation.requirement', {
                              current: requirement.current,
                              target: requirement.target,
                              stat: t(
                                `progress.${definition.requirement.stat}`,
                              ),
                            })}
                          />
                          <span className="text-muted-foreground text-xs">
                            {t('automation.requirement', {
                              current: requirement.current,
                              target: requirement.target,
                              stat: t(
                                `progress.${definition.requirement.stat}`,
                              ),
                            })}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            disabled={!canUnlock}
                            onClick={() => handleUnlockAutomation(id)}
                            data-testid={`egg-tower-unlock-${id}`}
                          >
                            {canUnlock
                              ? t('automation.unlockFor', {
                                  cost: definition.cost,
                                })
                              : t('automation.locked')}
                          </Button>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="gap-4 py-4">
            <CardContent className="flex flex-col gap-2 px-4 text-xs">
              <h2 className="text-sm font-semibold">{t('progress.title')}</h2>
              <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  {t('progress.eggsLaid')}: {hudState.stats.eggsLaid}
                </span>
                <span>
                  {t('progress.eggsCollected')}: {hudState.stats.eggsCollected}
                </span>
                <span>
                  {t('progress.eggsCooked')}: {hudState.stats.eggsCooked}
                </span>
                <span>
                  {t('progress.eggsSold')}: {hudState.stats.eggsSold}
                </span>
                <span>
                  {t('progress.customersServed')}:{' '}
                  {hudState.stats.customersServed}
                </span>
              </div>
            </CardContent>
          </Card>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsResetDialogOpen(true)}
            data-testid="egg-tower-reset"
          >
            {t('game.restart')}
          </Button>
        </aside>
      </div>

      {isResetDialogOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="egg-tower-reset-title"
            className="bg-card w-full max-w-sm rounded-xl border p-5 shadow-lg"
            data-testid="egg-tower-reset-dialog"
          >
            <h2 id="egg-tower-reset-title" className="text-base font-semibold">
              {t('game.resetConfirmTitle')}
            </h2>
            <p className="text-muted-foreground mt-2 text-sm">
              {t('game.resetConfirmDescription')}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsResetDialogOpen(false)}
                data-testid="egg-tower-reset-cancel"
              >
                {tCommon('action.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleReset}
                data-testid="egg-tower-reset-confirm"
              >
                {tCommon('action.confirm')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
