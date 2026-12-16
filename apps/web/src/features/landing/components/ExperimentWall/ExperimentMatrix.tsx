'use client';

import { cn } from 'cn';
import {
  EXPERIMENT_REGISTRY,
  type ExperimentKey,
} from '@/platform/experiments';
import { useExperimentPreferencesStore } from '@/stores';
import { ExperimentCell } from './ExperimentCell';
import styles from './ExperimentMatrix.module.css';

export interface ExperimentMatrixProps {
  onInspect: (key: ExperimentKey) => void;
  className: string | undefined;
}

export function ExperimentMatrix({
  onInspect,
  className,
}: ExperimentMatrixProps) {
  const flags = useExperimentPreferencesStore((state) => state.flags);
  const setFlagIndeterminate = useExperimentPreferencesStore(
    (state) => state.setFlagIndeterminate,
  );

  return (
    <fieldset
      aria-labelledby="experiments-title"
      className={cn(
        `experiment-matrix relative m-0 grid min-w-0 grid-cols-5 gap-0 border-s border-t border-border p-0 sm:grid-cols-10 lg:aspect-10/3 lg:grid-rows-3 lg:border-b`,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={`${styles.shadow} pointer-events-none absolute inset-0 z-0 hidden overflow-hidden lg:grid lg:grid-cols-10 lg:grid-rows-3`}
      >
        {Array.from({ length: 10 }, (_, index) => (
          <span key={index} />
        ))}
      </div>
      {EXPERIMENT_REGISTRY.public.map((item, index) => (
        <ExperimentCell
          key={item.key}
          item={item}
          index={index}
          active={flags[item.key]}
          onToggle={setFlagIndeterminate}
          onInspect={onInspect}
        />
      ))}
    </fieldset>
  );
}
