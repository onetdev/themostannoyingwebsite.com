'use client';

import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  FieldGroup,
  FieldLegend,
  FieldSet,
  Switch as FormSwitch,
} from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode } from 'react';
import { SettingsField } from '@/components/SettingsField';
import { groupExperimentsByCategory } from '../group-experiments';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
  type PublicExperimentEntry,
} from '../registry';

type ExperimentFlags = Readonly<Partial<Record<ExperimentKey, boolean>>>;

export type ExperimentSettingsProps = {
  flags: ExperimentFlags;
  /** Whether the store has rehydrated; exposed for E2E waits. */
  hydrated?: boolean;
  onToggle: (key: ExperimentKey, value: boolean | 'indeterminate') => void;
  onEnableAll: () => void;
  onDisableAll: () => void;
  /** Optional per-experiment configuration panel, rendered while enabled. */
  renderExtra?: (entry: PublicExperimentEntry, enabled: boolean) => ReactNode;
  className?: string;
  listClassName?: string;
};

/**
 * Registry-driven settings surface. It owns the grouping and row markup, but
 * not the experiment copy, which comes from each owning feature's namespace.
 */
export function ExperimentSettings({
  className = '',
  flags,
  hydrated = false,
  listClassName = '',
  onDisableAll,
  onEnableAll,
  onToggle,
  renderExtra,
}: ExperimentSettingsProps) {
  const t = useTranslations();
  const groups = groupExperimentsByCategory(EXPERIMENT_REGISTRY.public);

  return (
    <Card
      className={className}
      data-testid="pain-preferences"
      data-hydrated={hydrated ? 'true' : undefined}
      data-track-section="settings:pain-preferences"
    >
      <CardHeader>
        <CardTitle>{t('experiments.settings.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className={cn('flex flex-col gap-4', listClassName)}>
          {groups.map(({ category, items }) => (
            <FieldSet key={category.id} className="gap-3">
              <FieldLegend
                variant="label"
                className="mb-2 text-muted-foreground text-xs font-bold tracking-wider uppercase"
              >
                {t(category.labelKey)}
              </FieldLegend>
              <FieldGroup className="gap-3">
                {items.map((entry) => {
                  const enabled = Boolean(flags[entry.key]);
                  const label = t(entry.definition.labelKey);

                  return (
                    <Fragment key={entry.key}>
                      <SettingsField
                        label={label}
                        info={t(entry.definition.hintKey)}
                      >
                        {(id) => (
                          <FormSwitch
                            id={id}
                            name={entry.key}
                            aria-label={label}
                            checked={enabled}
                            onCheckedChange={(value) =>
                              onToggle(entry.key, value)
                            }
                          />
                        )}
                      </SettingsField>
                      {renderExtra?.(entry, enabled)}
                    </Fragment>
                  );
                })}
              </FieldGroup>
            </FieldSet>
          ))}
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center gap-3 border-t">
        <Button
          data-track="settings:pain-preferences:enable-all"
          onClick={onEnableAll}
        >
          {t('common.action.enableAll')}
        </Button>
        <Button
          variant="secondary"
          data-track="settings:pain-preferences:disable-all"
          onClick={onDisableAll}
        >
          {t('common.action.disableAll')}
        </Button>
      </CardFooter>
    </Card>
  );
}
