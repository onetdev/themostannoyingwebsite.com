import type { ShortVideoListItem } from '@maw/content-sdk';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  PageHeader,
} from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { PaginationControls } from '@/components/PaginationControls';
import { ShareButton } from '@/platform/share/components';

import { ShortGrid } from './ShortGrid';

export interface ShortsPageProps {
  shorts: ShortVideoListItem[];
  currentPage: number;
  pageCount: number;
  total: number;
  hrefForPage: (page: number) => string;
}

/**
 * The full shorts archive as a dense portrait grid.
 */
export async function ShortsPage({
  shorts,
  currentPage,
  pageCount,
  total,
  hrefForPage,
}: ShortsPageProps) {
  const t = await getTranslations('shorts');
  const hasShorts = shorts.length > 0;
  const showPagination = pageCount > 1;

  return (
    <div data-testid="shorts-page" data-track-section="content:shorts">
      <PageHeader
        title={t('archiveTitle')}
        description={t('archiveDescription')}
        actions={<ShareButton section="content:shorts" />}
      />
      {hasShorts && (
        <>
          <p
            className="text-muted-foreground mb-4 text-sm"
            data-testid="shorts-page-count"
          >
            {t('count', { count: total })}
          </p>
          <ShortGrid shorts={shorts} />
        </>
      )}
      {!hasShorts && (
        <Empty data-testid="shorts-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon="clapperboard" />
            </EmptyMedia>
            <EmptyTitle>{t('emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('emptyDescription')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {showPagination && (
        <PaginationControls
          currentPage={currentPage}
          pageCount={pageCount}
          hrefForPage={hrefForPage}
          label={t('pagination.navigation')}
          section="content:shorts"
          className="mt-10"
        />
      )}
    </div>
  );
}
