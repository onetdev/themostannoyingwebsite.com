import type {
  Article,
  ArticleListItem,
  Author,
  AuthorListItem,
  GetArticleListQueryParams,
  GetArticleListResponse,
  GetAuthorListQueryParams,
  GetShortVideoListQueryParams,
  GetShortVideoListResponse,
  LanguageCode,
  ShortVideo,
  ShortVideoListItem,
} from '@maw/content-sdk';
import type contentEnLocale from './i18n/en';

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

export interface ShortVideoService {
  getBySlug(slug: string, lang?: LanguageCode): Promise<ShortVideo | undefined>;
  list(
    params?: GetShortVideoListQueryParams,
  ): Promise<GetShortVideoListResponse>;
  listAll(
    params?: Omit<GetShortVideoListQueryParams, 'limit' | 'offset'>,
  ): Promise<ShortVideoListItem[]>;
}

export const DI = {
  ArticleService: Symbol.for('ArticleService'),
  AuthorService: Symbol.for('AuthorService'),
  ShortVideoService: Symbol.for('ShortVideoService'),
};

export type ContentI18nShape = typeof contentEnLocale;

declare global {
  interface AppEvents {
    'global-search:query': {
      query: string;
    };
  }
}
