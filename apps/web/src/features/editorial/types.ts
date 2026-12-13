import type {
  Article,
  ArticleListItem,
  Author,
  AuthorListItem,
  GetArticleListQueryParams,
  GetArticleListResponse,
  GetAuthorListQueryParams,
  LanguageCode,
} from '@maw/content-sdk';
import type editorialEnLocale from './i18n/en';

export interface ArticleService {
  getBySlug(slug: string, lang?: LanguageCode): Promise<Article | undefined>;
  list(params?: GetArticleListQueryParams): Promise<GetArticleListResponse>;
  listAll(
    params?: Omit<GetArticleListQueryParams, 'limit' | 'offset'>,
  ): Promise<ArticleListItem[]>;
}

export interface AuthorService {
  getBySlug(slug: string, lang?: LanguageCode): Promise<Author | undefined>;
  listAll(
    params?: Omit<GetAuthorListQueryParams, 'limit' | 'offset'>,
  ): Promise<AuthorListItem[]>;
}

export const DI = {
  ArticleService: Symbol.for('ArticleService'),
  AuthorService: Symbol.for('AuthorService'),
};

export type EditorialI18nShape = typeof editorialEnLocale;
