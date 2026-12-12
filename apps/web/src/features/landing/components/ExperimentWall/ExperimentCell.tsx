'use client';

import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import type { PainPointCatalogItem } from '../../pain-points';
import { PAIN_POINT_ACTIVE_CLASSES } from '../../pain-points';

export interface ExperimentCellProps {
  item: PainPointCatalogItem;
  index: number;
  active: boolean;
  onToggle: (key: PainPointCatalogItem['key'], value: boolean) => void;
  onInspect: (key: PainPointCatalogItem['key']) => void;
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
    active
      ? t('landing.experiments.state.on')
      : t('landing.experiments.state.off')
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
        'group relative flex aspect-square min-h-10 flex-col justify-between overflow-hidden border p-1.5 text-start transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:aspect-auto sm:h-full -ml-px -mt-px',
        active
          ? `border-border ${PAIN_POINT_ACTIVE_CLASSES[item.category]}`
          : 'border-border text-muted-foreground hover:border-primary/60 hover:bg-accent hover:text-foreground',
      )}
      data-testid="experiment-cell"
      data-pain-point={item.key}
      data-active={active}
    >
      <span className="font-mono text-[10px] leading-none opacity-60">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="font-mono text-[10px] leading-none font-bold tracking-wide">
        {t(item.shortKey)}
      </span>
    </button>
  );
}
