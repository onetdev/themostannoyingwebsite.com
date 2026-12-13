import type { Metadata } from 'next';
import { DebugPage } from '@/features/monitoring/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Debugger',
    robots: NOINDEX_ROBOTS,
  };
}

export default function Page() {
  return <DebugPage />;
}
