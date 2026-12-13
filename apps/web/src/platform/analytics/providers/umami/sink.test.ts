/**
 * @jest-environment jsdom
 */
import type { InteractionEvent } from '@/platform/telemetry/types';

import { createUmamiSink } from './sink';

type EventOverrides = Partial<Omit<InteractionEvent, 'props'>> & {
  props?: Record<string, unknown>;
};

function event(overrides: EventOverrides = {}): InteractionEvent {
  return {
    id: 'id-1',
    name: 'ui.click',
    category: 'ui',
    timestamp: 1_700_000_000_000,
    sessionId: 'session-1',
    route: '/en/articles/',
    locale: 'en',
    source: 'auto',
    props: { slot: 'button', tag: 'button' },
    ...overrides,
  } as unknown as InteractionEvent;
}

function installTracker() {
  const track = jest.fn();
  window.umami = { track };
  return track;
}

function setNavigatorValue(
  key: 'globalPrivacyControl' | 'doNotTrack',
  value: unknown,
): void {
  Object.defineProperty(navigator, key, {
    configurable: true,
    value,
  });
}

describe('umami sink', () => {
  afterEach(() => {
    delete window.umami;
    setNavigatorValue('globalPrivacyControl', undefined);
    setNavigatorValue('doNotTrack', undefined);
  });

  it('forwards the envelope and props as custom event data', () => {
    const track = installTracker();

    createUmamiSink().handle(event({ routeAlias: 'home', durationMs: 42 }));

    expect(track).toHaveBeenCalledWith('ui.click', {
      category: 'ui',
      route: '/en/articles/',
      routeAlias: 'home',
      durationMs: 42,
      slot: 'button',
      tag: 'button',
    });
  });

  it('never forwards the ephemeral session id or event id', () => {
    const track = installTracker();

    createUmamiSink().handle(event());

    const data = track.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(data).not.toHaveProperty('sessionId');
    expect(data).not.toHaveProperty('id');
  });

  it('does not double count pageviews or web vitals', () => {
    const track = installTracker();
    const sink = createUmamiSink();

    sink.handle(event({ name: 'nav.route-view', category: 'nav', props: {} }));
    sink.handle(event({ name: 'perf.web-vital', category: 'perf', props: {} }));

    expect(track).not.toHaveBeenCalled();
  });

  it('drops events scoped to a sensitive surface', () => {
    const track = installTracker();
    const sink = createUmamiSink();

    sink.handle(
      event({
        name: 'ui.select',
        props: {
          control: 'auth:gender',
          section: 'auth:signup',
        },
      }),
    );
    sink.handle(
      event({
        name: 'ui.select',
        props: { control: 'survey:answer' },
      }),
    );

    expect(track).not.toHaveBeenCalled();
  });

  it('honours globalPrivacyControl', () => {
    const track = installTracker();
    setNavigatorValue('globalPrivacyControl', true);

    createUmamiSink().handle(event());

    expect(track).not.toHaveBeenCalled();
  });

  it('honours doNotTrack', () => {
    const track = installTracker();
    setNavigatorValue('doNotTrack', '1');

    createUmamiSink().handle(event());

    expect(track).not.toHaveBeenCalled();
  });

  it('queues events until the tracker script is available', () => {
    const sink = createUmamiSink();

    sink.handle(event());

    expect(window.umami).toBeUndefined();

    const track = installTracker();
    sink.flush?.();

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('ui.click', expect.any(Object));
  });

  it('bounds the pending queue when the script never loads', () => {
    const sink = createUmamiSink();

    for (let index = 0; index < 60; index += 1) {
      sink.handle(event({ props: { slot: `slot-${index}` } }));
    }

    const track = installTracker();
    sink.flush?.();

    expect(track).toHaveBeenCalledTimes(50);
  });

  it('re-checks the opt-out before draining queued events', () => {
    const sink = createUmamiSink();
    sink.handle(event());

    const track = installTracker();
    setNavigatorValue('globalPrivacyControl', true);
    sink.flush?.();

    expect(track).not.toHaveBeenCalled();
  });

  it('clears the queue when the visitor opts out before the script loads', () => {
    const sink = createUmamiSink();
    sink.handle(event());

    setNavigatorValue('globalPrivacyControl', true);
    sink.flush?.();

    const track = installTracker();
    sink.flush?.();

    expect(track).not.toHaveBeenCalled();
  });
});
