import type {
  GetShortVideoListQueryParams,
  GetShortVideoListResponse,
  LanguageCode,
  ShortVideo,
  ShortVideoListItem,
} from '@maw/content-sdk';
import type shortsEnLocale from './i18n/en';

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
  ShortVideoService: Symbol.for('ShortVideoService'),
};

export type ShortsI18nShape = typeof shortsEnLocale;
