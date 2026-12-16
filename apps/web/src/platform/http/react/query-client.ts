import { isErr } from '@maw/utils/result';
import { QueryCache, QueryClient } from '@tanstack/react-query';
import { scrubMessage, track } from '@/platform/telemetry';
import { QueryError } from './QueryError';

const NO_RETRY_CODES = ['HTTP_401', 'HTTP_403', 'HTTP_404', 'HTTP_422'];
const RETRYABLE_CLIENT_STATUS_CODES = [408, 413, 429];
const MAX_QUERY_KEY_PARTS = 4;

function describeQueryKey(queryKey: readonly unknown[]): string {
  return queryKey
    .slice(0, MAX_QUERY_KEY_PARTS)
    .map((part) =>
      typeof part === 'string' || typeof part === 'number'
        ? String(part)
        : typeof part,
    )
    .join(':');
}

function readErrorCode(error: unknown): string {
  if (error instanceof QueryError) {
    return error.originalResult.error.code ?? 'QUERY_ERROR';
  }

  // Content API errors (and other HTTP errors) expose a numeric `status`
  // rather than a Result code.
  const status = readHttpStatus(error);

  if (status === undefined) {
    return 'UNKNOWN';
  }

  return status === 0 ? 'NETWORK_ERROR' : `HTTP_${status}`;
}

/**
 * Reads the HTTP status off an error without depending on a specific client
 * implementation (`ContentApiError`, `HTTPError`, …), which keeps this
 * platform module free of Content SDK coupling.
 */
function readHttpStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return undefined;
  }

  const status = (error as { status: unknown }).status;

  return typeof status === 'number' ? status : undefined;
}

function isNonRetryableClientError(error: unknown): boolean {
  const status = readHttpStatus(error);

  if (status === undefined) {
    return false;
  }

  if (RETRYABLE_CLIENT_STATUS_CODES.includes(status)) {
    return false;
  }

  return status >= 400 && status < 500;
}

/**
 * Query retry policy: retry transient failures (network errors, 5xx, and the
 * retryable 4xx codes), never client errors such as 401/403/404/422.
 */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 3) {
    return false;
  }

  if (isNonRetryableClientError(error)) {
    return false;
  }

  if (error instanceof QueryError && isErr(error.originalResult)) {
    const code = error.originalResult.error.code;

    if (code && NO_RETRY_CODES.includes(code)) {
      return false;
    }
  }

  return true;
}

export function getQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        track('error.query', {
          queryKey: describeQueryKey(query.queryKey),
          code: readErrorCode(error),
          message: scrubMessage(
            error instanceof Error ? error.message : String(error),
          ),
        });
      },
    }),
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
      },
    },
  });
}
