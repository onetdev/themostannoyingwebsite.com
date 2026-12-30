'use client';

import { Icon, type IconAliaseKey } from '@maw/ui-lib';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type GameState, getGoalStatus } from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import type { OverlayPanelId } from '../GameInfoOverlays';
import { hasActionablePanel } from '../overlays/purchasable';

/** One action inside the top bar: a drawer trigger or fullscreen. */
interface TopBarAction {
  id: string;
  icon: IconAliaseKey;
  label: string;
  testId: string;
  /** Red notification dot: something behind this icon is actionable now. */
  hasDot?: boolean;
  onSelect: () => void;
}

/**
 * Panel ids rendered as direct top-bar buttons. `loan` opens from the cash
 * pill on the left; `sound` and `help` live inside the settings cog menu.
 */
const PANEL_ORDER: readonly OverlayPanelId[] = [
  'farm',
  'staff',
  'goals',
  'progress',
];

const PANEL_ICON: Record<OverlayPanelId, IconAliaseKey> = {
  loan: 'sackDollar',
  farm: 'warehouse',
  staff: 'users',
  goals: 'trophy',
  progress: 'chartLine',
  sound: 'volumeHigh',
  help: 'info',
};

const GAP_PX = 4;

export interface TopBarActionsProps {
  state: GameState;
  activePanel: OverlayPanelId | null;
  isFullscreen: boolean;
  onTogglePanel: (panel: OverlayPanelId) => void;
  onToggleFullscreen?: () => void;
  onReset: () => void;
}

/**
 * Top-bar right group: overlay triggers, fullscreen and the settings cog in
 * one nowrap row. A ResizeObserver measures the slot; trailing direct actions
 * that no longer fit fold into one overflow `…` button. The settings cog is
 * always visible at the far right and gathers Audio, How to play and Start
 * over into one menu.
 */
export function TopBarActions({
  state,
  activePanel,
  isFullscreen,
  onTogglePanel,
  onToggleFullscreen,
  onReset,
}: TopBarActionsProps) {
  const t = useTranslations();
  const hasClaimableGoal = getGoalStatus(state).isClaimable;

  const actions: TopBarAction[] = PANEL_ORDER.map((id) => ({
    id,
    icon: PANEL_ICON[id],
    label: panelLabel(id, t),
    testId: `egg-tower-overlay-${id}`,
    hasDot:
      id === 'goals'
        ? hasClaimableGoal
        : id === 'farm' || id === 'staff'
          ? hasActionablePanel(state, id)
          : false,
    onSelect: () => onTogglePanel(id),
  }));

  if (onToggleFullscreen) {
    actions.push({
      id: 'fullscreen',
      icon: isFullscreen ? 'compress' : 'expand',
      label: isFullscreen
        ? t('game.exitFullscreen')
        : t('game.enterFullscreen'),
      testId: 'egg-tower-fullscreen-toggle',
      onSelect: onToggleFullscreen,
    });
  }

  const { slotRef, targetRef, availableWidth, actionWidth } =
    useTopBarMeasure();
  const visibleCount = computeVisibleCount(
    actions.length,
    availableWidth,
    actionWidth,
  );
  const visibleActions = actions.slice(0, visibleCount);
  const hiddenActions = actions.slice(visibleCount);
  const hasOverflow = hiddenActions.length > 0;
  const hasHiddenDot = hiddenActions.some((action) => action.hasDot);
  const isSettingsActive = activePanel === 'sound' || activePanel === 'help';

  return (
    <div
      className="pointer-events-auto flex min-w-0 flex-1 items-center justify-end gap-1"
      data-testid="egg-tower-overlay-rail"
    >
      <div
        ref={slotRef}
        className="relative flex min-w-0 flex-1 items-center justify-end gap-1"
      >
        <div
          ref={targetRef}
          aria-hidden
          className="pointer-events-none invisible absolute size-8 shrink-0 sm:size-9"
        />
        {visibleActions.map((action) => (
          <ActionButton
            key={action.id}
            action={action}
            isOpen={action.id === activePanel}
          />
        ))}
        {hasOverflow ? (
          <OverflowMenu hiddenActions={hiddenActions} hasDot={hasHiddenDot} />
        ) : null}
      </div>
      <SettingsMenu
        isActive={isSettingsActive}
        onOpenPanel={onTogglePanel}
        onReset={onReset}
      />
    </div>
  );
}

function panelLabel(
  panel: OverlayPanelId,
  t: ReturnType<typeof useTranslations>,
): string {
  switch (panel) {
    case 'loan':
      return t('loan.title');
    case 'farm':
      return t('buildings.title');
    case 'staff':
      return t('automation.title');
    case 'goals':
      return t('goals.title');
    case 'progress':
      return t('progress.title');
    case 'sound':
      return t('game.soundTitle');
    case 'help':
      return t('game.helpTitle');
  }
}

/**
 * Pure fit calculation: how many leading actions fit in `availableWidth`
 * alongside an overflow button when not all of them fit. Returns the full
 * count when everything fits (or until measured).
 */
export function computeVisibleCount(
  total: number,
  availableWidth: number | null,
  actionWidth: number | null,
): number {
  if (total === 0 || availableWidth === null || actionWidth === null) {
    return total;
  }
  const needed = (count: number) =>
    count * actionWidth + Math.max(0, count - 1) * GAP_PX;
  if (needed(total) <= availableWidth) {
    return total;
  }
  const overflowCost = actionWidth + GAP_PX;
  let count = 0;
  while (count < total && needed(count + 1) + overflowCost <= availableWidth) {
    count += 1;
  }
  return count;
}

function useTopBarMeasure() {
  const slotRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number | null>(null);
  const [actionWidth, setActionWidth] = useState<number | null>(null);

  useEffect(() => {
    const slot = slotRef.current;
    const target = targetRef.current;
    if (!slot || !target) {
      return;
    }
    const read = () => {
      const nextAvailable = slot.getBoundingClientRect().width;
      const nextAction = target.getBoundingClientRect().width;
      // Unmeasurable layouts (jsdom, hidden frame) keep everything visible
      // instead of folding every action into the overflow menu.
      if (nextAvailable <= 0 || nextAction <= 0) {
        return;
      }
      setAvailableWidth(nextAvailable);
      setActionWidth(nextAction);
    };
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(read);
    observer.observe(slot);
    observer.observe(target);
    read();
    return () => observer.disconnect();
  }, []);

  return { slotRef, targetRef, availableWidth, actionWidth };
}

function ActionButton({
  action,
  isOpen,
}: {
  action: TopBarAction;
  isOpen: boolean;
}) {
  const stateClass = isOpen
    ? 'bg-primary/15 text-primary'
    : 'hover:bg-foreground/10 text-foreground';
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={action.label}
      title={action.label}
      onClick={action.onSelect}
      data-testid={action.testId}
      className={`relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-9 ${stateClass}`}
    >
      <Icon icon={action.icon} aria-hidden className="size-4" />
      {action.hasDot ? (
        <span
          className="bg-destructive absolute top-0.5 right-0.5 size-2 rounded-full"
          data-testid={
            action.id === 'goals'
              ? 'egg-tower-goal-badge'
              : `${action.testId}-dot`
          }
          data-dot="actionable"
          aria-hidden
        />
      ) : null}
    </button>
  );
}

/** Shared outside-click / Escape dismissal for the top-bar popover menus. */
function useDismissMenu(
  containerRef: React.RefObject<HTMLDivElement | null>,
  isOpen: boolean,
  setIsOpen: (open: boolean) => void,
) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, containerRef, setIsOpen]);
}

function OverflowMenu({
  hiddenActions,
  hasDot,
}: {
  hiddenActions: TopBarAction[];
  /** True when at least one hidden action needs a red notification dot. */
  hasDot: boolean;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useDismissMenu(containerRef, isOpen, setIsOpen);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={t('hud.overflowActions')}
        title={t('hud.overflowActions')}
        onClick={() => setIsOpen((open) => !open)}
        data-testid="egg-tower-overlay-overflow"
        className={`relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-9 ${
          isOpen
            ? 'bg-primary/15 text-primary'
            : 'hover:bg-foreground/10 text-foreground'
        }`}
      >
        <Icon icon="ellipsis" aria-hidden className="size-4" />
        {hasDot ? (
          <span
            className="bg-destructive absolute top-0.5 right-0.5 size-2 rounded-full"
            data-testid="egg-tower-overlay-overflow-dot"
            data-dot="actionable"
            aria-hidden
          />
        ) : null}
      </button>
      {isOpen ? (
        <div
          role="menu"
          aria-label={t('hud.overflowActions')}
          data-testid="egg-tower-overflow-menu"
          className="bg-background/95 absolute top-full right-0 z-30 mt-1 flex w-44 flex-col rounded-xl border p-1 shadow-lg backdrop-blur-sm"
        >
          {hiddenActions.map((action) => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              aria-label={action.label}
              onClick={() => {
                setIsOpen(false);
                action.onSelect();
              }}
              data-testid={`${action.testId}-overflow`}
              className="hover:bg-muted text-foreground flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs"
            >
              <Icon icon={action.icon} aria-hidden className="size-3.5" />
              <span className="truncate">{action.label}</span>
              {action.hasDot ? (
                <span
                  className="bg-destructive ml-auto size-2 shrink-0 rounded-full"
                  data-testid={`${action.testId}-dot`}
                  data-dot="actionable"
                  aria-hidden
                />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface SettingsItem {
  id: 'audio' | 'help' | 'restart';
  icon: IconAliaseKey;
  label: string;
  testId: string;
  isDestructive?: boolean;
  onSelect: () => void;
}

/**
 * Settings cog at the far right of the top bar. It owns Audio, How to play
 * and Start over so those no longer take separate top-bar slots.
 */
function SettingsMenu({
  isActive,
  onOpenPanel,
  onReset,
}: {
  isActive: boolean;
  onOpenPanel: (panel: OverlayPanelId) => void;
  onReset: () => void;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const setIsOpenStable = useCallback((open: boolean) => setIsOpen(open), []);
  useDismissMenu(containerRef, isOpen, setIsOpenStable);

  const items: SettingsItem[] = [
    {
      id: 'audio',
      icon: 'volumeHigh',
      label: t('game.soundTitle'),
      testId: 'egg-tower-settings-audio',
      onSelect: () => onOpenPanel('sound'),
    },
    {
      id: 'help',
      icon: 'info',
      label: t('game.helpTitle'),
      testId: 'egg-tower-settings-help',
      onSelect: () => onOpenPanel('help'),
    },
    {
      id: 'restart',
      icon: 'rotate',
      label: t('game.restart'),
      testId: 'egg-tower-settings-restart',
      isDestructive: true,
      onSelect: onReset,
    },
  ];

  const isHighlighted = isOpen || isActive;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t('game.settingsTitle')}
        title={t('game.settingsTitle')}
        onClick={() => setIsOpen((open) => !open)}
        data-testid="egg-tower-settings-toggle"
        className={`relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-9 ${
          isHighlighted
            ? 'bg-primary/15 text-primary'
            : 'hover:bg-foreground/10 text-foreground'
        }`}
      >
        <Icon icon="settings" aria-hidden className="size-4" />
      </button>
      {isOpen ? (
        <div
          role="menu"
          aria-label={t('game.settingsTitle')}
          data-testid="egg-tower-settings-menu"
          className="bg-background/95 absolute top-full right-0 z-30 mt-1 flex w-44 flex-col rounded-xl border p-1 shadow-lg backdrop-blur-sm"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              aria-label={item.label}
              onClick={() => {
                setIsOpen(false);
                item.onSelect();
              }}
              data-testid={item.testId}
              className={`hover:bg-muted flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${
                item.isDestructive ? 'text-destructive' : 'text-foreground'
              }`}
            >
              <Icon icon={item.icon} aria-hidden className="size-3.5" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
