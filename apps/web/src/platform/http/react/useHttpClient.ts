'use client';

import { PlatformSymbols } from '@/platform/di/symbols';
import { useInjection } from '@/platform/react';
import type { HttpClient } from '../HttpClient';

export function useHttpClient(): HttpClient {
  return useInjection<HttpClient>(PlatformSymbols.HttpClient);
}
