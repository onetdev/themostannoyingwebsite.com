import { createPagination } from '@/platform/navigation/pagination';

export const articlesPagination = createPagination({
  pageSize: 12,
  basePath: '/articles',
});
