import { isUmamiConfigured } from './providers/umami/config';
import { createUmamiSink } from './providers/umami/sink';
import { createAnalyticsSinks } from './sinks';

jest.mock('./providers/umami/config', () => ({
  isUmamiConfigured: jest.fn(),
}));
jest.mock('./providers/umami/sink', () => ({
  createUmamiSink: jest.fn(() => ({ name: 'umami', handle: jest.fn() })),
}));

const isUmamiConfiguredMock = isUmamiConfigured as unknown as jest.Mock;
const createUmamiSinkMock = createUmamiSink as unknown as jest.Mock;

describe('createAnalyticsSinks', () => {
  it('returns the provider sink when analytics is configured', () => {
    isUmamiConfiguredMock.mockReturnValue(true);

    const sinks = createAnalyticsSinks();

    expect(createUmamiSinkMock).toHaveBeenCalledTimes(1);
    expect(sinks).toHaveLength(1);
  });

  it('returns no sinks when analytics is not configured', () => {
    isUmamiConfiguredMock.mockReturnValue(false);

    expect(createAnalyticsSinks()).toEqual([]);
    expect(createUmamiSinkMock).not.toHaveBeenCalled();
  });
});
