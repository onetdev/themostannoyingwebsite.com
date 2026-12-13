import type {
  AppHotkeyStatus,
  HotkeyPlatform,
  RegisteredAppHotkeyListItem,
} from '@/platform/keyboard';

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

export type HotkeyGroupChunk = {
  /** The group started in the previous column. */
  continued: boolean;
  groupKey: string;
  rows: HotkeyRowData[];
};

const GROUP_ORDER: AppTranslationKey[] = [
  'hotkeys.groups.general',
  'hotkeys.groups.search',
  'hotkeys.groups.navigation',
  'hotkeys.groups.actions',
  'hotkeys.groups.video',
];

type HotkeyFormatter = (
  hotkey: NonNullable<RegisteredAppHotkeyListItem['appHotkey']['hotkey']>,
  options: {
    platform?: HotkeyPlatform;
    sequenceSeparator?: string;
  },
) => string;

type BuildHotkeyRowsArgs = {
  /** Scope that currently owns the keyboard, if any. */
  exclusiveScope?: string | null;
  format: HotkeyFormatter;
  /** Hide rows with no available alias. Defaults to false. */
  hideUnavailable?: boolean;
  /** Whether shortcuts are enabled at all. Defaults to true. */
  hotkeysEnabled?: boolean;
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

/**
 * The help dialog disables the active surface's hotkeys while it is open so
 * the dialog can keep Space/Arrow. That is a transient, internal state, not a
 * reason to tell the user those shortcuts are disabled: the list should still
 * describe the controls of the surface that owns the keyboard.
 */
function resolveStatus(
  status: AppHotkeyStatus,
  {
    exclusiveScope,
    hotkeysEnabled,
    scope,
  }: {
    exclusiveScope: string | null | undefined;
    hotkeysEnabled: boolean;
    scope: string | undefined;
  },
): AppHotkeyStatus {
  const isOwnedByActiveScope =
    hotkeysEnabled && exclusiveScope != null && scope === exclusiveScope;

  return isOwnedByActiveScope && status === 'disabled' ? 'active' : status;
}

export function buildHotkeyRows({
  exclusiveScope = null,
  format,
  hideUnavailable = false,
  hotkeysEnabled = true,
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

    const effectiveStatus = resolveStatus(status, {
      exclusiveScope,
      hotkeysEnabled,
      scope: appHotkey.scope,
    });

    if (hideUnavailable && effectiveStatus !== 'active') {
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
      addAlias(existing, label, effectiveStatus);
      continue;
    }

    merged.set(key, {
      descriptionKey: appHotkey.meta?.description,
      groupKey,
      id: key,
      labels: [{ label, status: effectiveStatus }],
      nameKey,
      status: effectiveStatus,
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

// Descriptions make a row taller than a key-only row, so they weigh more when
// balancing the two columns. Integer weights keep the comparison exact.
const ROW_WEIGHT = 2;
const DESCRIBED_ROW_WEIGHT = 3;

type WeightedRow = {
  groupKey: string;
  row: HotkeyRowData;
  weight: number;
};

function flattenGroups(groups: HotkeyGroupData[]): WeightedRow[] {
  return groups.flatMap(([groupKey, rows]) =>
    rows.map((row) => ({
      groupKey,
      row,
      weight: row.descriptionKey ? DESCRIBED_ROW_WEIGHT : ROW_WEIGHT,
    })),
  );
}

function toChunks(entries: WeightedRow[]): HotkeyGroupChunk[] {
  const chunks: HotkeyGroupChunk[] = [];

  for (const entry of entries) {
    const last = chunks[chunks.length - 1];

    if (last && last.groupKey === entry.groupKey) {
      last.rows.push(entry.row);
    } else {
      chunks.push({
        continued: false,
        groupKey: entry.groupKey,
        rows: [entry.row],
      });
    }
  }

  return chunks;
}

/**
 * Splits the rows into two columns with roughly equal rendered heights. Rows
 * keep their order, and a group may continue in the second column so one long
 * group cannot leave a mostly empty column.
 */
export function splitHotkeyGroups(
  groups: HotkeyGroupData[],
): [HotkeyGroupChunk[], HotkeyGroupChunk[]] {
  const rows = flattenGroups(groups);

  if (rows.length <= 1) {
    return [toChunks(rows), []];
  }

  const totalWeight = rows.reduce((total, entry) => total + entry.weight, 0);
  let leftWeight = 0;
  let splitIndex = 1;
  let bestDifference = Number.POSITIVE_INFINITY;

  for (let index = 1; index < rows.length; index += 1) {
    leftWeight += rows[index - 1]?.weight ?? 0;
    const difference = Math.abs(totalWeight - leftWeight * 2);

    if (difference < bestDifference) {
      bestDifference = difference;
      splitIndex = index;
    }
  }

  const left = toChunks(rows.slice(0, splitIndex));
  const right = toChunks(rows.slice(splitIndex));
  const lastLeft = left[left.length - 1];
  const firstRight = right[0];

  if (lastLeft && firstRight && lastLeft.groupKey === firstRight.groupKey) {
    firstRight.continued = true;
  }

  return [left, right];
}
