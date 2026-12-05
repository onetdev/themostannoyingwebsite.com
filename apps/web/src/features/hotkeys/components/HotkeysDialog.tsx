'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Separator,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
} from '@maw/ui-lib';
import {
  type AppHotkeyStatus,
  type HotkeyPlatform,
  useAppHotkeyList,
  useFormatForDisplay,
} from '@tanstack/react-hotkeys';
import { useTranslations } from 'next-intl';
import { Fragment, useMemo, useState } from 'react';
import { useUserPreferencesStore } from '@/stores';

type AppHotkeyList = ReturnType<typeof useAppHotkeyList>;
type DisplayFormatter = ReturnType<typeof useFormatForDisplay>;

type PlatformFilter = 'auto' | HotkeyPlatform;

const GROUP_ORDER: AppTranslationKey[] = [
  'hotkeys.groups.general',
  'hotkeys.groups.search',
  'hotkeys.groups.navigation',
  'hotkeys.groups.actions',
];

type HotkeyRow = {
  descriptionKey?: string;
  groupKey: string;
  id: string;
  labels: string[];
  nameKey: string;
  status: AppHotkeyStatus;
};

function mergeStatus(
  current: AppHotkeyStatus | undefined,
  next: AppHotkeyStatus,
): AppHotkeyStatus {
  if (current === 'active' || next === 'active') {
    return 'active';
  }

  if (current === 'suspended' || next === 'suspended') {
    return 'suspended';
  }

  if (current === 'disabled' || next === 'disabled') {
    return 'disabled';
  }

  return next;
}

function addAlias(
  row: HotkeyRow,
  label: string,
  status: AppHotkeyStatus,
): void {
  if (!row.labels.includes(label)) {
    row.labels.push(label);
  }

  row.status = mergeStatus(row.status, status);
}

type BuildHotkeyRowsArgs = {
  format: DisplayFormatter;
  items: AppHotkeyList;
  platform: PlatformFilter;
  sequenceSeparator: string;
};

function buildHotkeyRows({
  format,
  items,
  platform,
  sequenceSeparator,
}: BuildHotkeyRowsArgs): HotkeyRow[] {
  const merged = new Map<string, HotkeyRow>();

  for (const { appHotkey, status } of items) {
    const hotkey = appHotkey.hotkey;

    if (!hotkey || status === 'inactive' || status === 'unbound') {
      continue;
    }

    const nameKey = appHotkey.meta?.name ?? appHotkey.id;
    const groupKey = appHotkey.meta?.group ?? 'hotkeys.groups.general';
    const key = `${groupKey}::${nameKey}`;
    const label = format(hotkey, {
      platform: platform === 'auto' ? undefined : platform,
      sequenceSeparator: ` ${sequenceSeparator} `,
    });
    const existing = merged.get(key);

    if (existing) {
      addAlias(existing, label, status);
      continue;
    }

    merged.set(key, {
      descriptionKey: appHotkey.meta?.description,
      groupKey,
      id: key,
      labels: [label],
      nameKey,
      status,
    });
  }

  return Array.from(merged.values());
}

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

function HotkeysDialogBody() {
  const t = useTranslations('hotkeys');
  const tGlobal = useTranslations();
  const hotkeyList = useAppHotkeyList();
  const formatForDisplay = useFormatForDisplay();
  const hotkeysEnabled = useUserPreferencesStore(
    (state) => state.hotkeysEnabled,
  );
  const suspendCharacterKeys = useUserPreferencesStore(
    (state) => state.suspendCharacterKeys,
  );
  const setHotkeysEnabled = useUserPreferencesStore(
    (state) => state.setHotkeysEnabled,
  );
  const setSuspendCharacterKeys = useUserPreferencesStore(
    (state) => state.setSuspendCharacterKeys,
  );
  const [platform, setPlatform] = useState<PlatformFilter>('auto');

  const rows = useMemo(
    () =>
      buildHotkeyRows({
        format: formatForDisplay,
        items: hotkeyList,
        platform,
        sequenceSeparator: t('keys.thenSeparator'),
      }),
    [formatForDisplay, hotkeyList, platform, t],
  );

  const groups = useMemo(() => {
    const byGroup = new Map<string, HotkeyRow[]>();

    for (const row of rows) {
      const group = byGroup.get(row.groupKey) ?? [];
      group.push(row);
      byGroup.set(row.groupKey, group);
    }

    return Array.from(byGroup.entries()).sort(([left], [right]) => {
      const leftIndex = GROUP_ORDER.indexOf(left as AppTranslationKey);
      const rightIndex = GROUP_ORDER.indexOf(right as AppTranslationKey);
      const leftOrder = leftIndex === -1 ? GROUP_ORDER.length : leftIndex;
      const rightOrder = rightIndex === -1 ? GROUP_ORDER.length : rightIndex;

      return leftOrder - rightOrder;
    });
  }, [rows]);

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
          {t('platform.label')}
        </span>
        <ToggleGroup
          value={[platform]}
          onValueChange={(values) => {
            const next = values[0];

            if (
              next === 'auto' ||
              next === 'mac' ||
              next === 'windows' ||
              next === 'linux'
            ) {
              setPlatform(next);
            }
          }}
          variant="outline"
          size="sm"
          aria-label={t('platform.label')}
        >
          <ToggleGroupItem value="auto">{t('platform.auto')}</ToggleGroupItem>
          <ToggleGroupItem value="mac">{t('platform.mac')}</ToggleGroupItem>
          <ToggleGroupItem value="windows">
            {t('platform.windows')}
          </ToggleGroupItem>
          <ToggleGroupItem value="linux">{t('platform.linux')}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Separator />

      <div className="grid gap-5 md:grid-cols-2">
        {groups.map(([groupKey, groupRows]) => (
          <section key={groupKey} className="flex flex-col gap-2">
            <h3 className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
              {tGlobal(groupKey as AppTranslationKey)}
            </h3>
            <dl className="flex flex-col gap-3">
              {groupRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start justify-between gap-4"
                >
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
              ))}
            </dl>
          </section>
        ))}
      </div>

      <Separator />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="hotkeys-enabled" className="font-medium text-sm">
              {t('settings.enabled')}
            </label>
            <p className="text-muted-foreground text-xs">
              {t('settings.enabledHint')}
            </p>
          </div>
          <Switch
            id="hotkeys-enabled"
            checked={hotkeysEnabled}
            onCheckedChange={setHotkeysEnabled}
          />
        </div>

        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="hotkeys-suspend-character-keys"
              className="font-medium text-sm"
            >
              {t('settings.suspendCharacterKeys')}
            </label>
            <p className="text-muted-foreground text-xs">
              {t('settings.suspendCharacterKeysHint')}
            </p>
          </div>
          <Switch
            id="hotkeys-suspend-character-keys"
            checked={suspendCharacterKeys}
            onCheckedChange={setSuspendCharacterKeys}
          />
        </div>
      </div>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          {t('close')}
        </DialogClose>
      </DialogFooter>
    </>
  );
}

export type HotkeysDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function HotkeysDialog({ open, onOpenChange }: HotkeysDialogProps) {
  const t = useTranslations('hotkeys');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl lg:max-w-4xl"
        data-testid="hotkeys-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        {open ? <HotkeysDialogBody /> : null}
      </DialogContent>
    </Dialog>
  );
}
