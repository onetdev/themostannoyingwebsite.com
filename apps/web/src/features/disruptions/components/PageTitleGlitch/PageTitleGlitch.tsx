'use client';

import { usePool } from '@/platform/content-pools';
import { useExperimentPreferencesStore, useRuntimeStore } from '@/stores';
import {
  useArrayPagedTitle,
  useGlitchyTitle,
  useMarqueeTitle,
} from '../../hooks';

/**
 * Pain point of manipulating the page title. Unfortunatelly the refresh rate
 * is quite low and the title is not updated as frequently as I would like.
 */
export function PageTitleGlitch() {
  const isVisible = useRuntimeStore((state) => state.document.isVisible);
  const inactiveMarquee = useExperimentPreferencesStore(
    (state) => state.flags['pageTitle.inactiveMarquee'],
  );
  const randomGlitch = useExperimentPreferencesStore(
    (state) => state.flags['pageTitle.randomGlitch'],
  );
  const inactiveArrayPaged = useExperimentPreferencesStore(
    (state) => state.flags['pageTitle.inactiveArrayPaged'],
  );
  const hasInteracted = useRuntimeStore(
    (state) => state.userActivation.unlocked,
  );

  const marqueeVariants = usePool('marquee-titles');
  const arrayPagedVariants = usePool('paged-titles');

  useMarqueeTitle({
    enabled: !!(
      inactiveMarquee &&
      marqueeVariants.length > 0 &&
      hasInteracted &&
      !isVisible
    ),
    text: marqueeVariants[0],
  });

  useGlitchyTitle({
    enabled: !!(randomGlitch && hasInteracted && isVisible),
  });

  useArrayPagedTitle({
    enabled: !!(inactiveArrayPaged && hasInteracted && !isVisible),
    texts: arrayPagedVariants,
  });

  return null;
}
