import type { Container } from 'inversify';
import { CommentService } from '@/features/comments/services';
import { DI as DIComments } from '@/features/comments/types';
import { ArticleService, AuthorService } from '@/features/editorial/services';
import { DI as DIEditorial } from '@/features/editorial/types';
import { OnlySpamsService } from '@/features/marketing/services';
import { DI as DIMarketing } from '@/features/marketing/types';
import { ShortVideoService } from '@/features/shorts/services';
import { DI as DIShorts } from '@/features/shorts/types';
import { configureBaseContainer } from './container.base';

/**
 * Server container: the client-safe base plus bindings whose services
 * `import 'server-only'`.
 *
 * These services must never be registered in the browser container, which is
 * why the client and server containers intentionally differ.
 */
export function configureServerContainer(container: Container) {
  configureBaseContainer(container);

  container
    .bind(DIEditorial.ArticleService)
    .to(ArticleService)
    .inSingletonScope();
  container
    .bind(DIEditorial.AuthorService)
    .to(AuthorService)
    .inSingletonScope();
  container
    .bind(DIShorts.ShortVideoService)
    .to(ShortVideoService)
    .inSingletonScope();
  container
    .bind(DIMarketing.OnlySpamsService)
    .to(OnlySpamsService)
    .inSingletonScope();
  container
    .bind(DIComments.CommentService)
    .to(CommentService)
    .inSingletonScope();
}
