"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const msw_1 = require("msw");
const node_1 = require("msw/node");
const index_1 = require("../../src/index");
const types_1 = require("../../src/types");
const BASE_URL = 'http://localhost:3000';
const server = (0, node_1.setupServer)();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
describe('SidecarClient.trackEvent', () => {
    it('sends correct payload with injected tenantId and returns EventResponse', async () => {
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
        expect(result).toEqual(mockResponse);
        expect(capturedBody).toMatchObject({
            tenantId: 'tenant-abc',
            journey: 'smart-form',
            sessionId: 'sess-001',
            eventType: 'keystroke',
        });
    });
    it('injects tenantId even when caller does not provide it', async () => {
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
        expect(capturedBody['tenantId']).toBe('my-tenant');
    });
});
describe('SidecarClient.getDecision', () => {
    it('returns DecisionResponse on 200', async () => {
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
        expect(result).toEqual(mockDecision);
    });
    it('injects tenantId into the decision request body', async () => {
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
        expect(capturedBody['tenantId']).toBe('injected-tenant');
    });
});
describe('SidecarError on non-2xx responses', () => {
    it('throws SidecarError with status and body on 400', async () => {
        const errorBody = { errors: [{ field: 'journey', message: 'required' }] };
        server.use(msw_1.http.post(`${BASE_URL}/events`, async () => {
            return msw_1.HttpResponse.json(errorBody, { status: 400 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 't1' });
        await expect(client.trackEvent({ journey: '', sessionId: 's1', eventType: 'e', payload: {} })).rejects.toMatchObject({
            status: 400,
            body: errorBody,
        });
    });
    it('throws SidecarError with status and body on 503', async () => {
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
        expect(thrown).toBeInstanceOf(types_1.SidecarError);
        const sidecarErr = thrown;
        expect(sidecarErr.status).toBe(503);
        expect(sidecarErr.body).toEqual(errorBody);
    });
    it('throws SidecarError with status 401 on unauthorized', async () => {
        server.use(msw_1.http.post(`${BASE_URL}/events`, async () => {
            return msw_1.HttpResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }));
        const client = (0, index_1.createClient)({ baseUrl: BASE_URL, tenantId: 'bad-tenant' });
        await expect(client.trackEvent({ journey: 'j', sessionId: 's', eventType: 'e', payload: {} })).rejects.toMatchObject({ status: 401 });
    });
});
