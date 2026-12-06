'use client';

import { Badge } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import {
  type HotkeyGroupChunk,
  type HotkeyGroupData,
  type HotkeyRowData,
  splitHotkeyGroups,
} from '../utils/hotkey-rows';

function HotkeyKey({
  label,
  muted = false,
}: {
  label: string;
  muted?: boolean;
}) {
  return (
    <kbd
      dir="ltr"
      className={cn(
        'inline-flex h-6 items-center rounded-md border border-border bg-muted px-1.5 font-mono text-foreground text-xs whitespace-nowrap',
        muted &&
          'text-muted-foreground line-through decoration-muted-foreground/60',
      )}
    >
      {label}
    </kbd>
  );
}

function HotkeyRow({ row }: { row: HotkeyRowData }) {
  const t = useTranslations('hotkeys');
  const tGlobal = useTranslations();

  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">
          {tGlobal(row.nameKey as AppTranslationKey)}
        </span>
        {row.descriptionKey && (
          <span className="text-muted-foreground text-xs">
            {tGlobal(row.descriptionKey as AppTranslationKey)}
          </span>
        )}
      </dt>
      <dd className="flex flex-wrap items-center justify-end gap-1.5 lg:shrink-0 lg:flex-nowrap">
        {row.status === 'suspended' && (
          <Badge variant="outline">{t('status.suspended')}</Badge>
        )}
        {row.status === 'disabled' && (
          <Badge variant="outline">{t('status.disabled')}</Badge>
        )}
        {row.labels.map((label, index) => {
          const muted =
            label.status !== 'active' && label.status !== row.status;

          return (
            <Fragment key={`${row.id}-${label.label}`}>
              {index > 0 && (
                <span className="text-muted-foreground text-xs">
                  {t('keys.or')}
                </span>
              )}
              <HotkeyKey label={label.label} muted={muted} />
              {muted && (
                <span className="sr-only">
                  {label.status === 'suspended'
                    ? t('status.suspended')
                    : t('status.disabled')}
                </span>
              )}
            </Fragment>
          );
        })}
      </dd>
    </div>
  );
}

function HotkeyGroup({ continued, groupKey, rows }: HotkeyGroupChunk) {
  const tGlobal = useTranslations();

  return (
    <section>
      <h3
        className={cn(
          'mb-1.5 font-bold text-muted-foreground text-xs uppercase tracking-wider',
          continued && 'hidden lg:block',
        )}
      >
        {tGlobal(groupKey as AppTranslationKey)}
      </h3>
      <dl className="space-y-2.5">
        {rows.map((row) => (
          <HotkeyRow key={row.id} row={row} />
        ))}
      </dl>
    </section>
  );
}

export function HotkeysList({ groups }: { groups: HotkeyGroupData[] }) {
  const [leftGroups, rightGroups] = splitHotkeyGroups(groups);

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-4">
        {leftGroups.map((chunk) => (
          <HotkeyGroup key={chunk.groupKey} {...chunk} />
        ))}
      </div>
      <div className="flex flex-col gap-4">
        {rightGroups.map((chunk) => (
          <HotkeyGroup key={chunk.groupKey} {...chunk} />
        ))}
      </div>
    </div>
  );
}
