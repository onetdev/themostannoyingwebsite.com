'use client';

import { Button } from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategory,
} from '@/platform/experiments';
import { EXPERIMENT_CARD_ACCENT_CLASSES } from '../../experiment-card';

export type ExperimentFilterValue = 'all' | ExperimentCategory;

export interface ExperimentFilterProps {
  value: ExperimentFilterValue;
  onChange: (value: ExperimentFilterValue) => void;
}

const ACTIVE_FILTER_CLASSES =
  'aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90';

export function ExperimentFilter({ value, onChange }: ExperimentFilterProps) {
  const t = useTranslations();

  return (
    <fieldset
      className="m-0 flex min-w-0 flex-wrap items-center gap-2 border-0 p-0"
      aria-label={t('experimentsPage.filter.label')}
      data-testid="experiment-filter"
    >
      <span
        className="text-muted-foreground font-mono text-[10px] font-bold tracking-wider uppercase"
        aria-hidden="true"
      >
        {t('experimentsPage.filter.label')}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-pressed={value === 'all'}
        onClick={() => onChange('all')}
        className={cn(ACTIVE_FILTER_CLASSES)}
        data-testid="experiment-filter-all"
      >
        {t('experimentsPage.filter.all')}
      </Button>
      {EXPERIMENT_CATEGORIES.map((category) => (
        <Button
          key={category.id}
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={value === category.id}
          onClick={() => onChange(category.id)}
          className={cn(ACTIVE_FILTER_CLASSES)}
          data-testid={`experiment-filter-${category.id}`}
        >
          <span
            className={cn(
              'size-2 rounded-[1px]',
              EXPERIMENT_CARD_ACCENT_CLASSES[category.id],
            )}
            aria-hidden="true"
          />
          {t(category.labelKey)}
        </Button>
      ))}
    </fieldset>
  );
}
