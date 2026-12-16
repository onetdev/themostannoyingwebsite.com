'use client';

import { useEffect } from 'react';
import { emit } from '@/platform/events/event-bus';
import type { RouteAlias } from '@/schemas';

interface ReportRouteVisitProps {
  route: RouteAlias;
}

export function ReportRouteVisit({ route }: ReportRouteVisitProps) {
  useEffect(() => {
    emit('route:visit', { route });
  }, [route]);

  return null;
}
