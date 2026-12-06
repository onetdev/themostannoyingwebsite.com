import type {
  AppHotkeyStatus,
  Hotkey,
  HotkeyPlatform,
  RegisteredAppHotkeyListItem,
} from '@tanstack/react-hotkeys';

export type PlatformFilter = 'auto' | HotkeyPlatform;

export type HotkeyLabelData = {
  label: string;
  status: AppHotkeyStatus;
};

export type HotkeyRowData = {
  descriptionKey?: string;
  groupKey: string;
  id: string;
  labels: HotkeyLabelData[];
  nameKey: string;
  status: AppHotkeyStatus;
};

export type HotkeyGroupData = [string, HotkeyRowData[]];

const GROUP_ORDER: AppTranslationKey[] = [
  'hotkeys.groups.general',
  'hotkeys.groups.search',
  'hotkeys.groups.navigation',
  'hotkeys.groups.actions',
  'hotkeys.groups.video',
];

type HotkeyFormatter = (
  hotkey: Hotkey,
  options: {
    platform?: HotkeyPlatform;
    sequenceSeparator?: string;
  },
) => string;

type BuildHotkeyRowsArgs = {
  format: HotkeyFormatter;
  items: ReadonlyArray<RegisteredAppHotkeyListItem>;
  platform: PlatformFilter;
  sequenceSeparator: string;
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
  row: HotkeyRowData,
  label: string,
  status: AppHotkeyStatus,
): void {
  const existing = row.labels.find((entry) => entry.label === label);

  if (existing) {
    existing.status = mergeStatus(existing.status, status);
  } else {
    row.labels.push({ label, status });
  }

  row.status = mergeStatus(row.status, status);
}

export function buildHotkeyRows({
  format,
  items,
  platform,
  sequenceSeparator,
}: BuildHotkeyRowsArgs): HotkeyRowData[] {
  const merged = new Map<string, HotkeyRowData>();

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
      labels: [{ label, status }],
      nameKey,
      status,
    });
  }

  return Array.from(merged.values());
}

export function groupHotkeyRows(rows: HotkeyRowData[]): HotkeyGroupData[] {
  const byGroup = new Map<string, HotkeyRowData[]>();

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
}
