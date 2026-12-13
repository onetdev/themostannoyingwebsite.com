import type {
  NewsletterStep,
  PoolType,
  PrizeWheelSegment,
  SpamSample,
  SurveyQuestion,
} from '@maw/content-sdk';

/**
 * Content API resources consumed as pools.
 *
 * Covers every generic string pool plus the dedicated structured resources.
 * Generic pools yield plain strings; dedicated resources yield structured
 * items (with stable IDs and API-supplied behavior).
 *
 * The types live with the pool seam, not with any consuming feature, so
 * features can depend on the hydrated cache without importing each other.
 */
export type ContentPoolType =
  | PoolType
  | 'survey'
  | 'prize-wheel'
  | 'newsletter'
  | 'spam-sample';

export interface ContentPoolItemMap {
  names: string;
  comments: string;
  'chat-bubble-messages': string;
  'loading-messages': string;
  'top-searches': string;
  'marquee-titles': string;
  'paged-titles': string;
  'cancellation-reasons': string;
  'social-proof-names': string;
  'social-proof-locations': string;
  testimonials: string;
  survey: SurveyQuestion;
  'prize-wheel': PrizeWheelSegment;
  newsletter: NewsletterStep;
  'spam-sample': SpamSample;
}

/** Item type of a given Content API pool. */
export type ContentPoolItem<T extends ContentPoolType> = ContentPoolItemMap[T];
