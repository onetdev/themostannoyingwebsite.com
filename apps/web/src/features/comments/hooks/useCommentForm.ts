'use client';

import { useForm } from 'react-hook-form';
import { useZodFormValidator } from '@/hooks/useZodFormValidator';
import { useLogger } from '@/platform/react';
import { type CommentFormData, getCommentFormDataSchema } from '../schemas';

interface UseCommentFormProps {
  onSuccess?: (data: CommentFormData) => void;
}

export function useCommentForm({ onSuccess }: UseCommentFormProps) {
  const logger = useLogger('useCommentForm');
  const resolver = useZodFormValidator(getCommentFormDataSchema);
  const methods = useForm<CommentFormData>({
    resolver,
    defaultValues: {
      name: '',
      content: '',
      captcha: '',
    },
  });

  const onSubmit = async (data: CommentFormData) => {
    try {
      // Simulate submission
      await new Promise((resolve) => setTimeout(resolve, 1000));
      logger.info(data, 'Comment submitted');
      onSuccess?.(data);
      methods.reset();
    } catch (err: unknown) {
      logger.warn('Comment submission failed', err);
      methods.setError('root', { message: (err as Error).message });
    }
  };

  return {
    ...methods,
    onSubmit,
  };
}
