'use client';

import { useForm } from 'react-hook-form';
import { useZodFormValidator } from '@/hooks/useZodFormValidator';
import { emit } from '@/platform/events/event-bus';
import { useLogger } from '@/platform/react';
import { type EventTestFormData, getEventTestFormDataSchema } from '../schemas';

export const signupFormDefaultValues: EventTestFormData = {
  eventType: '',
  payload: '',
};

export function useEventTestForm() {
  const logger = useLogger('useEventTesterForm');
  const resolver = useZodFormValidator(getEventTestFormDataSchema);
  const methods = useForm<EventTestFormData>({
    resolver,
    defaultValues: signupFormDefaultValues,
  });

  const onSubmit = async (data: EventTestFormData) => {
    try {
      const parsedPayload = data.payload ? JSON.parse(data.payload) : undefined;
      emit(data.eventType as keyof AppEvents, parsedPayload);
    } catch (err: unknown) {
      logger.error('Failed to emit message', err);
    }
  };

  return {
    ...methods,
    onSubmit,
  };
}
