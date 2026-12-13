'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useExperimentPreferencesStore, useRuntimeStore } from '@/stores';

// The rating dialog renders a Lottie animation (`@lottiefiles/dotlottie-web`,
// ~60 KB) and is only mounted once the page-view threshold is reached.
const RatingDialog = dynamic(
  () => import('./RatingDialog').then((module) => module.RatingDialog),
  { ssr: false },
);

export interface RatingDialogTriggerProps {
  pageViewsThreshold?: number;
}

export function RatingDialogTrigger({
  pageViewsThreshold = 5,
}: RatingDialogTriggerProps) {
  const isEnabled = useExperimentPreferencesStore(
    (state) => state.flags.ratingDialog,
  );
  const navigationCount = useRuntimeStore((state) => state.navigationCount);
  const [isOpen, setIsOpen] = useState(false);
  const [shownForCount, setShownForCount] = useState(0);

  useEffect(() => {
    if (
      isEnabled &&
      navigationCount > 0 &&
      navigationCount % pageViewsThreshold === 0 &&
      navigationCount !== shownForCount
    ) {
      setIsOpen(true);
      setShownForCount(navigationCount);
    }
  }, [isEnabled, navigationCount, pageViewsThreshold, shownForCount]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
  };

  if (!isOpen) {
    return null;
  }

  return <RatingDialog isOpen={isOpen} onOpenChange={handleOpenChange} />;
}
