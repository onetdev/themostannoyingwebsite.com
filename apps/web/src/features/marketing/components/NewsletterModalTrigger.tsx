'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useScrollDistanceTrigger } from '@/hooks';
import { useEvent } from '@/platform/react';
import { useExperimentPreferencesStore, useRuntimeStore } from '@/stores';

// The modal owns the newsletter form (react-hook-form + zod resolver, ~95 KB)
// and is only mounted after a scroll/popstate trigger.
const NewsletterModal = dynamic(
  () => import('./NewsletterModal').then((module) => module.NewsletterModal),
  { ssr: false },
);

export interface NewsletterModalTriggerProps {
  scrollDistanceTrigger?: number;
}

export function NewsletterModalTrigger({
  scrollDistanceTrigger = 450,
}: NewsletterModalTriggerProps) {
  const autoTrigger = useExperimentPreferencesStore(
    (state) => state.flags.newsletterModal,
  );
  const document = useRuntimeStore((state) => state.document);
  const [modalVisible, setModalVisible] = useState(false);

  useEvent('ui:newsletter-modal:show', () => setModalVisible(true));

  useScrollDistanceTrigger({
    threshold: scrollDistanceTrigger,
    onTrigger: () => {
      if (!autoTrigger) return;
      setModalVisible(true);
    },
  });

  useEffect(() => {
    if (document.hasEverBeenVisible && !document.isVisible && autoTrigger) {
      setModalVisible(true);
    }
  }, [document.hasEverBeenVisible, document.isVisible, autoTrigger]);

  const onModalDismiss = () => {
    setModalVisible(false);
  };

  if (!modalVisible) {
    return null;
  }

  return <NewsletterModal visible={modalVisible} onDismiss={onModalDismiss} />;
}
