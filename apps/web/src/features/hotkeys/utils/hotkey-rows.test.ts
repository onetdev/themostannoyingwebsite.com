import type {
  AppHotkeyStatus,
  RegisteredAppHotkeyListItem,
} from '@tanstack/react-hotkeys';
import { appHotkeys } from '@/app/bootstrap/hotkeys/registry';
import { SHORTS_HOTKEY_SCOPE } from '@/platform/keyboard/scopes';
import {
  buildHotkeyRows,
  type HotkeyGroupData,
  type HotkeyRowData,
  splitHotkeyGroups,
} from './hotkey-rows';

type AppHotkeyId = keyof typeof appHotkeys;

function item({
  id = 'video.next',
  status,
}: {
  id?: AppHotkeyId;
  status: AppHotkeyStatus;
}): RegisteredAppHotkeyListItem {
  return {
    appHotkey: appHotkeys[id],
    isCustom: false,
    registrations: [],
    status,
  };
}

function build(
  items: RegisteredAppHotkeyListItem[],
  overrides: Partial<Parameters<typeof buildHotkeyRows>[0]> = {},
) {
  return buildHotkeyRows({
    exclusiveScope: SHORTS_HOTKEY_SCOPE,
    format: () => 'key',
    hotkeysEnabled: true,
    items,
    platform: 'auto',
    sequenceSeparator: 'then',
    ...overrides,
  });
}

describe('buildHotkeyRows', () => {
  it('treats the exclusive scope as active while the help dialog is open', () => {
    const rows = build([item({ status: 'disabled' })]);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe('active');
    expect(rows[0]?.labels[0]?.status).toBe('active');
  });

  it('keeps disabled rows when shortcuts are globally disabled', () => {
    const rows = build([item({ status: 'disabled' })], {
      hotkeysEnabled: false,
    });

    expect(rows[0]?.status).toBe('disabled');
  });

  it('does not mark suspended scoped rows as active', () => {
    const rows = build([item({ status: 'suspended' })]);

    expect(rows[0]?.status).toBe('suspended');
  });

  it('hides unavailable rows when requested', () => {
    const rows = build(
      [
        item({ id: 'video.next', status: 'active' }),
        item({ id: 'video.previous', status: 'suspended' }),
        item({ id: 'video.close', status: 'disabled' }),
      ],
      { exclusiveScope: null, hideUnavailable: true },
    );

    expect(rows.map((row) => row.id)).toEqual([
      'hotkeys.groups.video::content.hotkeys.video.next',
    ]);
  });

  it('keeps unavailable rows when hiding is disabled', () => {
    const rows = build(
      [
        item({ id: 'video.next', status: 'suspended' }),
        item({ id: 'video.previous', status: 'disabled' }),
      ],
      { exclusiveScope: null, hideUnavailable: false },
    );

    expect(rows).toHaveLength(2);
  });
});

function row(descriptionKey?: string): HotkeyRowData {
  return {
    descriptionKey,
    groupKey: 'hotkeys.groups.video',
    id: descriptionKey ?? 'id',
    labels: [],
    nameKey: 'name',
    status: 'active',
  };
}

function group(key: string, rows: HotkeyRowData[]): HotkeyGroupData {
  return [key, rows];
}

describe('splitHotkeyGroups', () => {
  it('splits a long group and marks the continuation', () => {
    const groups = [
      group('general', [row('description')]),
      group('search', [row('description')]),
      group(
        'navigation',
        Array.from({ length: 9 }, () => row('description')),
      ),
      group(
        'actions',
        Array.from({ length: 3 }, () => row('description')),
      ),
    ];

    const [left, right] = splitHotkeyGroups(groups);

    expect(left.map((chunk) => chunk.groupKey)).toEqual([
      'general',
      'search',
      'navigation',
    ]);
    expect(left.at(-1)?.rows).toHaveLength(5);
    expect(right[0]).toMatchObject({
      continued: true,
      groupKey: 'navigation',
    });
    expect(right[0]?.rows).toHaveLength(4);
    expect(right[1]?.groupKey).toBe('actions');
  });

  it('does not mark a split at a group boundary as continued', () => {
    const groups = [
      group('general', [row('description')]),
      group('search', [row('description')]),
      group(
        'navigation',
        Array.from({ length: 9 }, () => row('description')),
      ),
      group(
        'actions',
        Array.from({ length: 3 }, () => row('description')),
      ),
      group(
        'video',
        Array.from({ length: 13 }, () => row()),
      ),
    ];

    const [left, right] = splitHotkeyGroups(groups);

    expect(left.map((chunk) => chunk.groupKey)).toEqual([
      'general',
      'search',
      'navigation',
    ]);
    expect(right.map((chunk) => chunk.groupKey)).toEqual(['actions', 'video']);
    expect(right.every((chunk) => !chunk.continued)).toBe(true);
  });
});
