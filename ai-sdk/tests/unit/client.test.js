"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const msw_1 = require("msw");
const node_1 = require("msw/node");
const index_1 = require("../../src/index");
const types_1 = require("../../src/types");
const BASE_URL = 'http://localhost:3000';
const server = (0, node_1.setupServer)();
(0, globals_1.beforeAll)(() => server.listen({ onUnhandledRequest: 'error' }));
(0, globals_1.afterEach)(() => server.resetHandlers());
(0, globals_1.afterAll)(() => server.close());
(0, globals_1.describe)('SidecarClient.trackEvent', () => {
    (0, globals_1.it)('sends correct payload with injected tenantId and returns EventResponse', async () => {
        const mockResponse = {
            eventId: 'evt-123',
            requestId: 'req-456',
        };
        let capturedBody;
        server.use(msw_1.http.post(`${BASE_URL}/events`, async ({ request }) => {
            capturedBody = await request.json();
            return msw_1.HttpResponse.json(mockResponse, { status: 202 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'tenant-abc' });
        const result = await client.trackEvent({
            journey: 'smart-form',
            sessionId: 'sess-001',
            eventType: 'keystroke',
            payload: { field: 'username' },
        });
        (0, globals_1.expect)(result).toEqual(mockResponse);
        (0, globals_1.expect)(capturedBody).toMatchObject({
            tenantId: 'tenant-abc',
            journey: 'smart-form',
            sessionId: 'sess-001',
            eventType: 'keystroke',
        });
    });
    (0, globals_1.it)('injects tenantId even when caller does not provide it', async () => {
        let capturedBody = {};
        server.use(msw_1.http.post(`${BASE_URL}/events`, async ({ request }) => {
            capturedBody = (await request.json());
            return msw_1.HttpResponse.json({ eventId: 'e1', requestId: 'r1' }, { status: 202 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'my-tenant' });
        await client.trackEvent({
            journey: 'checkout',
            sessionId: 's1',
            eventType: 'focus',
            payload: {},
        });
        (0, globals_1.expect)(capturedBody['tenantId']).toBe('my-tenant');
    });
});
(0, globals_1.describe)('SidecarClient.getDecision', () => {
    (0, globals_1.it)('returns DecisionResponse on 200', async () => {
        const mockDecision = {
            action: 'proceed',
            message: 'User looks engaged',
            confidence: 0.87,
            model_version: 'v1.2',
        };
        server.use(msw_1.http.post(`${BASE_URL}/decision`, async () => {
            return msw_1.HttpResponse.json(mockDecision, { status: 200 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'tenant-xyz' });
        const result = await client.getDecision({
            journey: 'smart-form',
            context: {
                time_spent: 120,
                keystrokes: 45,
                backspaces: 3,
                focus_count: 2,
            },
        });
        (0, globals_1.expect)(result).toEqual(mockDecision);
    });
    (0, globals_1.it)('injects tenantId into the decision request body', async () => {
        let capturedBody = {};
        server.use(msw_1.http.post(`${BASE_URL}/decision`, async ({ request }) => {
            capturedBody = (await request.json());
            return msw_1.HttpResponse.json({ action: 'proceed', message: 'ok', confidence: 0.9, model_version: 'v1' }, { status: 200 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'injected-tenant' });
        await client.getDecision({
            journey: 'checkout',
            context: { time_spent: 60, keystrokes: 20, backspaces: 1, focus_count: 1 },
        });
        (0, globals_1.expect)(capturedBody['tenantId']).toBe('injected-tenant');
    });
});
(0, globals_1.describe)('SidecarError on non-2xx responses', () => {
    (0, globals_1.it)('throws SidecarError with status and body on 400', async () => {
        const errorBody = { errors: [{ field: 'journey', message: 'required' }] };
        server.use(msw_1.http.post(`${BASE_URL}/events`, async () => {
            return msw_1.HttpResponse.json(errorBody, { status: 400 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 't1' });
        await (0, globals_1.expect)(client.trackEvent({ journey: '', sessionId: 's1', eventType: 'e', payload: {} })).rejects.toMatchObject({
            status: 400,
            body: errorBody,
        });
    });
    (0, globals_1.it)('throws SidecarError with status and body on 503', async () => {
        const errorBody = { error: 'Service unavailable', requestId: 'req-999' };
        server.use(msw_1.http.post(`${BASE_URL}/decision`, async () => {
            return msw_1.HttpResponse.json(errorBody, { status: 503 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 't1' });
        let thrown;
        try {
            await client.getDecision({
                journey: 'smart-form',
                context: { time_spent: 10, keystrokes: 5, backspaces: 0, focus_count: 1 },
            });
        }
        catch (err) {
            thrown = err;
        }
        (0, globals_1.expect)(thrown).toBeInstanceOf(types_1.SidecarError);
        const sidecarErr = thrown;
        (0, globals_1.expect)(sidecarErr.status).toBe(503);
        (0, globals_1.expect)(sidecarErr.body).toEqual(errorBody);
    });
    (0, globals_1.it)('throws SidecarError with status 401 on unauthorized', async () => {
        server.use(msw_1.http.post(`${BASE_URL}/events`, async () => {
            return msw_1.HttpResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'bad-tenant' });
        await (0, globals_1.expect)(client.trackEvent({ journey: 'j', sessionId: 's', eventType: 'e', payload: {} })).rejects.toMatchObject({ status: 401 });
    });
});
