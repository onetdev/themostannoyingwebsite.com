'use client';

import { PlatformSymbols } from '@/platform/di/symbols';
import { useDiContext } from '@/platform/react';
import type { AppService } from '../services/AppService';

export const useAppService = () => {
  const { container } = useDiContext();
  return container.get<AppService>(PlatformSymbols.AppService);
};
