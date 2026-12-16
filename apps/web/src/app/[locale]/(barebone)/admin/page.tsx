import type { Metadata } from 'next';
import { AdminAuthPage } from '@/features/auth/components';
import { NOINDEX_ROBOTS } from '@/platform/seo/robots';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Admin',
    robots: NOINDEX_ROBOTS,
  };
}

export default function Page() {
  return <AdminAuthPage />;
}
