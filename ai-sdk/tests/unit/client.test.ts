import { describe, it, expect, beforeAll, afterEach, afterAll } from '@jest/globals';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createClient } from '../../src/index';
import { SidecarError, EventResponse, DecisionResponse } from '../../src/types';

const BASE_URL = 'http://localhost:3000';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('SidecarClient.trackEvent', () => {
  it('sends correct payload with injected tenantId and returns EventResponse', async () => {
    const mockResponse: EventResponse = {
      eventId: 'evt-123',
      requestId: 'req-456',
    };

    let capturedBody: unknown;

    server.use(
      http.post(`${BASE_URL}/events`, async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json(mockResponse, { status: 202 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 'tenant-abc' });
    const result = await client.trackEvent({
      journey: 'smart-form',
      sessionId: 'sess-001',
      eventType: 'keystroke',
      payload: { field: 'username' },
    });

    expect(result).toEqual(mockResponse);
    expect(capturedBody).toMatchObject({
      tenantId: 'tenant-abc',
      journey: 'smart-form',
      sessionId: 'sess-001',
      eventType: 'keystroke',
    });
  });

  it('injects tenantId even when caller does not provide it', async () => {
    let capturedBody: Record<string, unknown> = {};

    server.use(
      http.post(`${BASE_URL}/events`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ eventId: 'e1', requestId: 'r1' }, { status: 202 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 'my-tenant' });
    await client.trackEvent({
      journey: 'checkout',
      sessionId: 's1',
      eventType: 'focus',
      payload: {},
    });

    expect(capturedBody['tenantId']).toBe('my-tenant');
  });
});

describe('SidecarClient.getDecision', () => {
  it('returns DecisionResponse on 200', async () => {
    const mockDecision: DecisionResponse = {
      action: 'NO_ACTION',
      message: 'User looks engaged',
      confidence: 0.87,
      model_version: 'v1.2',
      rule_id: null,
      experiment_variant: null,
      scope: { type: 'GLOBAL' },
      drop_off_risk: null,
      drop_off_confidence: null,
    };

    server.use(
      http.post(`${BASE_URL}/decision`, async () => {
        return HttpResponse.json(mockDecision, { status: 200 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 'tenant-xyz' });
    const result = await client.getDecision({
      journey: 'smart-form',
      context: {
        time_spent: 120,
        keystrokes: 45,
        backspaces: 3,
        focus_count: 2,
      },
    });

    expect(result).toEqual(mockDecision);
    expect(result.rule_id).toBeNull();
    expect(result.experiment_variant).toBeNull();
  });

  it('injects tenantId into the decision request body', async () => {
    let capturedBody: Record<string, unknown> = {};

    server.use(
      http.post(`${BASE_URL}/decision`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            action: 'NO_ACTION',
            message: 'ok',
            confidence: 0.9,
            model_version: 'v1',
            rule_id: null,
            experiment_variant: null,
            scope: { type: 'GLOBAL' },
            drop_off_risk: null,
            drop_off_confidence: null,
          },
          { status: 200 }
        );
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 'injected-tenant' });
    await client.getDecision({
      journey: 'checkout',
      context: { time_spent: 60, keystrokes: 20, backspaces: 1, focus_count: 1 },
    });

    expect(capturedBody['tenantId']).toBe('injected-tenant');
  });
});

describe('SidecarError on non-2xx responses', () => {
  it('throws SidecarError with status and body on 400', async () => {
    const errorBody = { errors: [{ field: 'journey', message: 'required' }] };

    server.use(
      http.post(`${BASE_URL}/events`, async () => {
        return HttpResponse.json(errorBody, { status: 400 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 't1' });

    await expect(
      client.trackEvent({ journey: '', sessionId: 's1', eventType: 'e', payload: {} })
    ).rejects.toMatchObject({
      status: 400,
      body: errorBody,
    });
  });

  it('throws SidecarError with status and body on 503', async () => {
    const errorBody = { error: 'Service unavailable', requestId: 'req-999' };

    server.use(
      http.post(`${BASE_URL}/decision`, async () => {
        return HttpResponse.json(errorBody, { status: 503 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 't1' });

    let thrown: unknown;
    try {
      await client.getDecision({
        journey: 'smart-form',
        context: { time_spent: 10, keystrokes: 5, backspaces: 0, focus_count: 1 },
      });
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(SidecarError);
    const sidecarErr = thrown as SidecarError;
    expect(sidecarErr.status).toBe(503);
    expect(sidecarErr.body).toEqual(errorBody);
  });

  it('throws SidecarError with status 401 on unauthorized', async () => {
    server.use(
      http.post(`${BASE_URL}/events`, async () => {
        return HttpResponse.json({ error: 'Unauthorized' }, { status: 401 });
      })
    );

    const client = createClient({ baseUrl: BASE_URL, tenantId: 'bad-tenant' });

    await expect(
      client.trackEvent({ journey: 'j', sessionId: 's', eventType: 'e', payload: {} })
    ).rejects.toMatchObject({ status: 401 });
  });
});
