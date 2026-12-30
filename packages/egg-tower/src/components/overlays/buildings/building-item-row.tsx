'use client';

import { Badge, Icon, type IconAliaseKey } from '@maw/ui-lib';
import { formatCurrency } from '@maw/utils/formatter';
import { type ReactNode, useId, useState } from 'react';
import { useTranslations } from '#/i18n/use-translations';
import type { ItemStatus } from './item-status';

/** A sub-purchase chip shown in row 2 of a building item. */
export interface BuildingChip {
  id: string;
  icon: IconAliaseKey;
  label: string;
  /** Cost or level text shown after the label. */
  meta?: string;
  status: ItemStatus;
  testId?: string;
  /** Renders the chip as a button when provided (buy / upgrade action). */
  onSelect?: () => void;
  disabled?: boolean;
}

const STATUS_ICON: Record<ItemStatus, IconAliaseKey | null> = {
  purchasable: null,
  locked: 'lock',
  complete: 'check',
};

/**
 * One collapsible row in the Buildings drawer.
 *
 * Row 1: icon + title (+ level) with a lock/check glyph on the right when the
 * item is locked or completed. Row 2: compact chips for that building's
 * upgrades/purchasables. Details (stats, descriptions, progress, buy/refund)
 * are hidden by default and toggled from the chevron.
 */
export function BuildingItemRow({
  testId,
  icon,
  title,
  level,
  status,
  chips = [],
  summary,
  details,
}: {
  testId?: string;
  icon: IconAliaseKey;
  title: string;
  /** Level text such as `Level 2 / 5` or `Coop level 3`. */
  level?: string;
  status: ItemStatus;
  chips?: readonly BuildingChip[];
  /** Optional compact line always shown under the title (e.g. count). */
  summary?: ReactNode;
  details: ReactNode;
}) {
  const t = useTranslations();
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  const statusIcon = STATUS_ICON[status];
  const hasDetails = details !== null && details !== undefined;

  return (
    <div
      className="border-border flex flex-col gap-2 rounded-lg border p-3 text-xs"
      data-testid={testId}
      data-status={status}
      data-expanded={isExpanded ? 'true' : 'false'}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <Icon
            icon={icon}
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          <span className="truncate">{title}</span>
          {level ? (
            <span className="text-muted-foreground shrink-0 text-xs font-normal">
              {level}
            </span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {statusIcon ? (
            <span
              className={`flex size-5 items-center justify-center rounded-full ${
                status === 'locked'
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-primary/15 text-primary'
              }`}
              data-testid={testId ? `${testId}-status` : undefined}
              data-status-icon={status}
              title={t(`buildings.itemState.${status}` as never)}
            >
              <Icon icon={statusIcon} aria-hidden className="size-2.5" />
            </span>
          ) : null}
          {hasDetails ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={detailsId}
              aria-label={
                isExpanded ? t('buildings.collapse') : t('buildings.expand')
              }
              title={
                isExpanded ? t('buildings.collapse') : t('buildings.expand')
              }
              onClick={() => setIsExpanded((open) => !open)}
              data-testid={testId ? `${testId}-details-toggle` : undefined}
              className="text-muted-foreground hover:text-foreground hover:bg-foreground/10 flex size-5 items-center justify-center rounded-md transition-colors"
            >
              <Icon
                icon="chevronDown"
                aria-hidden
                className={`size-3 transition-transform ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : null}
        </span>
      </div>

      {summary ? (
        <div className="text-muted-foreground text-xs">{summary}</div>
      ) : null}

      {chips.length > 0 ? (
        <div
          className="flex flex-wrap gap-1.5"
          data-testid={testId ? `${testId}-chips` : undefined}
        >
          {chips.map((chip) => (
            <BuildingChipView key={chip.id} chip={chip} />
          ))}
        </div>
      ) : null}

      {hasDetails && isExpanded ? (
        <div
          id={detailsId}
          className="border-border flex flex-col gap-2 border-t pt-2"
          data-testid={testId ? `${testId}-details` : undefined}
        >
          {details}
        </div>
      ) : null}
    </div>
  );
}

function BuildingChipView({ chip }: { chip: BuildingChip }) {
  const t = useTranslations();
  const statusIcon = STATUS_ICON[chip.status];
  const isComplete = chip.status === 'complete';
  const isLocked = chip.status === 'locked';
  const content = (
    <>
      <Icon icon={chip.icon} aria-hidden className="size-3 shrink-0" />
      <span className="truncate">{chip.label}</span>
      {chip.meta ? (
        <span className="text-muted-foreground shrink-0 tabular-nums">
          {chip.meta}
        </span>
      ) : null}
      {statusIcon ? (
        <Icon icon={statusIcon} aria-hidden className="size-2.5 shrink-0" />
      ) : null}
    </>
  );
  const tone = isComplete
    ? 'border-primary/30 bg-primary/10 text-primary'
    : isLocked
      ? 'border-border bg-muted/40 text-muted-foreground'
      : 'border-border bg-card text-foreground';
  if (chip.onSelect && !isComplete && !isLocked) {
    return (
      <button
        type="button"
        onClick={chip.onSelect}
        disabled={chip.disabled}
        aria-label={`${chip.label}${chip.meta ? ` ${chip.meta}` : ''}`}
        title={
          chip.disabled
            ? `${chip.label} · ${t('buildings.itemState.locked')}`
            : `${chip.label}${chip.meta ? ` ${chip.meta}` : ''}`
        }
        data-testid={chip.testId}
        data-status={chip.status}
        className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${tone} hover:bg-foreground/10 disabled:cursor-not-allowed disabled:opacity-60`}
      >
        {content}
      </button>
    );
  }
  return (
    <span
      title={`${chip.label}${chip.meta ? ` ${chip.meta}` : ''}`}
      data-testid={chip.testId}
      data-status={chip.status}
      className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${tone}`}
    >
      {content}
    </span>
  );
}

/** Compact cost text shared by chips. */
export function costLabel(cost: number): string {
  return formatCurrency(cost);
}

/** Small pill badge used inside details (e.g. `Pasture full`). */
export function DetailBadge({ children }: { children: ReactNode }) {
  return (
    <Badge variant="secondary" className="w-fit text-xs">
      {children}
    </Badge>
  );
}
