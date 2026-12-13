'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import type {
  ExperimentKey,
  PublicExperimentEntry,
} from '@/platform/experiments';
import { EXPERIMENT_ACTIVE_CLASSES } from '../../experiment-wall';

export interface ExperimentCellProps {
  item: PublicExperimentEntry;
  index: number;
  active: boolean;
  onToggle: (key: ExperimentKey, value: boolean) => void;
  onInspect: (key: ExperimentKey) => void;
}

export function ExperimentCell({
  item,
  index,
  active,
  onToggle,
  onInspect,
}: ExperimentCellProps) {
  const t = useTranslations();
  const label = `${t(item.labelKey)} — ${
    active ? t('experiments.state.on') : t('experiments.state.off')
  }`;

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={t(item.labelKey)}
      onClick={() => {
        onToggle(item.key, !active);
        onInspect(item.key);
      }}
      onMouseEnter={() => onInspect(item.key)}
      onFocus={() => onInspect(item.key)}
      className={cn(
        'group relative z-10 flex aspect-square min-h-10 cursor-pointer flex-col justify-between overflow-hidden border-e border-b p-1.5 text-start transition-[background-color,border-color] duration-150 outline-none focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-ring/60 lg:aspect-auto lg:h-full',
        active
          ? `border-border bg-card before:absolute before:inset-0 before:-z-10 ${EXPERIMENT_ACTIVE_CLASSES[item.category]}`
          : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground hover:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--color-primary)_60%,transparent)]',
      )}
      data-testid="experiment-cell"
      data-pain-point={item.key}
      data-active={active}
      // No `data-track`: the wall is registered as a sensitive section, so we
      // deliberately do not label individual experiment toggles.
    >
      <span className="font-mono text-[10px] leading-none opacity-60 transition-colors duration-150">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="font-mono text-[10px] leading-none font-bold tracking-wide transition-colors duration-150">
        {item.shortCode}
      </span>
    </button>
  );
}
