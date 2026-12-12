'use client';

import { usePainPreferencesStore } from '@/stores';
import { PAIN_POINT_CATALOG } from '../../pain-points';
import { ExperimentCell } from './ExperimentCell';

export interface ExperimentMatrixProps {
  onInspect: (key: string) => void;
}

export function ExperimentMatrix({ onInspect }: ExperimentMatrixProps) {
  const flags = usePainPreferencesStore((state) => state.flags);
  const setFlagIndeterminate = usePainPreferencesStore(
    (state) => state.setFlagIndeterminate,
  );

  return (
    <fieldset
      aria-labelledby="experiments-title"
      className="experiment-matrix m-0 grid min-w-0 grid-cols-5 gap-0 border p-0 sm:aspect-[10/3] sm:grid-cols-10 sm:grid-rows-3"
    >
      {PAIN_POINT_CATALOG.map((item, index) => (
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
