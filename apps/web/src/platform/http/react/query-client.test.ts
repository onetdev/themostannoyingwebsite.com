import {
  ContentApiCorsError,
  ContentApiError,
  ContentApiNetworkError,
  ContentApiNotFoundError,
  ContentApiServerError,
  ContentApiValidationError,
} from '@maw/content-sdk';
import type { ResultErr } from '@maw/utils/result';
import { QueryError } from './QueryError';
import { shouldRetryQuery } from './query-client';

const failedResult = (message: string, code: string): ResultErr => ({
  success: false,
  error: { message, code },
  metadata: { timestamp: new Date(0).toISOString() },
});

describe('shouldRetryQuery', () => {
  it('does not retry a 403 CORS error', () => {
    expect(shouldRetryQuery(0, new ContentApiCorsError())).toBe(false);
  });

  it.each([
    new ContentApiValidationError(),
    new ContentApiNotFoundError(),
    new ContentApiError(401, 'UNAUTHORIZED', 'Unauthorized'),
    new ContentApiError(422, 'UNPROCESSABLE', 'Unprocessable'),
  ])('does not retry non-retryable client error %s', (error) => {
    expect(shouldRetryQuery(0, error)).toBe(false);
  });

  it.each([
    new ContentApiError(408, 'REQUEST_TIMEOUT', 'Timeout'),
    new ContentApiError(413, 'PAYLOAD_TOO_LARGE', 'Too large'),
    new ContentApiError(429, 'RATE_LIMITED', 'Rate limited'),
  ])('retries transient client error %s', (error) => {
    expect(shouldRetryQuery(0, error)).toBe(true);
  });

  it('retries server errors and network failures', () => {
    expect(shouldRetryQuery(0, new ContentApiServerError(503))).toBe(true);
    expect(
      shouldRetryQuery(0, new ContentApiNetworkError(new Error('offline'))),
    ).toBe(true);
    expect(shouldRetryQuery(0, new Error('unexpected'))).toBe(true);
  });

  it('stops after three failures', () => {
    expect(shouldRetryQuery(2, new ContentApiServerError(500))).toBe(true);
    expect(shouldRetryQuery(3, new ContentApiServerError(500))).toBe(false);
  });

  it('honours the no-retry result codes carried by QueryError', () => {
    const forbidden = new QueryError(
      'Forbidden',
      failedResult('Forbidden', 'HTTP_403'),
    );
    const serverError = new QueryError(
      'Server error',
      failedResult('Server error', 'HTTP_500'),
    );

    expect(shouldRetryQuery(0, forbidden)).toBe(false);
    expect(shouldRetryQuery(0, serverError)).toBe(true);
  });
});
