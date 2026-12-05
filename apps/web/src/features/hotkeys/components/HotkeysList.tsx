'use client';

import { Badge } from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import type { HotkeyGroupData, HotkeyRowData } from '../utils/hotkey-rows';

function HotkeyKey({ label }: { label: string }) {
  return (
    <kbd
      dir="ltr"
      className="inline-flex h-6 items-center rounded-md border border-border bg-muted px-1.5 font-mono text-foreground text-xs whitespace-nowrap"
    >
      {label}
    </kbd>
  );
}

function HotkeyRow({ row }: { row: HotkeyRowData }) {
  const t = useTranslations('hotkeys');
  const tGlobal = useTranslations();

  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="flex flex-col gap-0.5">
        <span className="text-sm">
          {tGlobal(row.nameKey as AppTranslationKey)}
        </span>
        {row.descriptionKey && (
          <span className="text-muted-foreground text-xs">
            {tGlobal(row.descriptionKey as AppTranslationKey)}
          </span>
        )}
      </dt>
      <dd className="flex flex-wrap items-center justify-end gap-1.5">
        {row.status === 'suspended' && (
          <Badge variant="outline">{t('status.suspended')}</Badge>
        )}
        {row.status === 'disabled' && (
          <Badge variant="outline">{t('status.disabled')}</Badge>
        )}
        {row.labels.map((label, index) => (
          <Fragment key={`${row.id}-${label}`}>
            {index > 0 && (
              <span className="text-muted-foreground text-xs">
                {t('keys.or')}
              </span>
            )}
            <HotkeyKey label={label} />
          </Fragment>
        ))}
      </dd>
    </div>
  );
}

function HotkeyGroup({
  groupKey,
  rows,
}: {
  groupKey: string;
  rows: HotkeyRowData[];
}) {
  const tGlobal = useTranslations();

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
        {tGlobal(groupKey as AppTranslationKey)}
      </h3>
      <dl className="flex flex-col gap-3">
        {rows.map((row) => (
          <HotkeyRow key={row.id} row={row} />
        ))}
      </dl>
    </section>
  );
}

export function HotkeysList({ groups }: { groups: HotkeyGroupData[] }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {groups.map(([groupKey, rows]) => (
        <HotkeyGroup key={groupKey} groupKey={groupKey} rows={rows} />
      ))}
    </div>
  );
}
