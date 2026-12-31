import { createApp } from '@chamvi/app';
import type { IApp } from '@chamvi/app';
import {
    afterAll,
    beforeAll,
    expect,
    it,
    vi,
} from 'vitest';
import { example } from '../../src/agents/example.ts';
import { modules } from '../../src/modules.ts';
import { fakeModel, fakeModels } from '../utils/model.ts';
import { freePort } from '../utils/port.ts';

const TOKEN = 'test-token-0000000001';
const WEAK_TOKEN = 'test-token-0000000002';
let base: string;
let app: IApp;

beforeAll(async () => {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    app = createApp({
        model: 'anthropic/claude-sonnet-5-5',
        agents: [example],
        modules,
        models: fakeModels(fakeModel([
            { toolCalls: [{ toolName: 'count_words', input: { text: 'one two three' } }] },
            { text: 'Three words.' },
        ])),
    });
    await app.start({
        env: {
            PORT: String(port),
            HOST: '127.0.0.1',
            SCHEDULER: 'false',
            TOKENS: JSON.stringify([{
                value: TOKEN,
                id: 'test',
                permissions: '*',
            }, {
                value: WEAK_TOKEN,
                id: 'weak',
                permissions: [],
            }]),
        },
    });
});
afterAll(async () => app?.stop());

function post(payload: unknown, token: string | undefined = TOKEN): Promise<Response> {
    return fetch(`${base}/agents/example/runs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ payload, idempotencyKey: 'starter-request' }),
    });
}

it('is ready once start resolves', async () => {
    expect((await fetch(`${base}/readyz`)).status).toBe(200);
});

it('serves the dashboard and its JavaScript from the installed UI build', async () => {
    const res = await fetch(`${base}/ui/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/html/);
    const html = await res.text();
    const script = /<script[^>]+src="([^"]+)"/.exec(html)?.[1];
    expect(script).toBeDefined();
    const asset = await fetch(new URL(script!, `${base}/ui/`));
    expect(asset.status).toBe(200);
    expect(asset.headers.get('content-type')).toMatch(/javascript/);
});

it('authenticates the dashboard API', async () => {
    expect((await fetch(`${base}/me`)).status).toBe(401);
    const res = await fetch(`${base}/me`, { headers: { authorization: `Bearer ${TOKEN}` } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: 'test', kind: 'token' });
    const check = await fetch(`${base}/authorization/check`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ names: ['chamvi_agent_run'] }),
    });
    expect(check.status).toBe(200);
    expect(await check.json()).toEqual({ permissions: ['chamvi_agent_run'] });
});

it.each([undefined, 'not-a-valid-token'])('refuses run intake with token %j', async (token) => {
    // Explicitly construct the unauthenticated request, not the helper default.
    const res = await fetch(`${base}/agents/example/runs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ payload: { text: 'a' } }),
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe('Bearer');
});

it.each([
    ['empty', { text: '' }],
    ['too long', { text: 'x'.repeat(10_001) }],
    ['missing', {}],
])('rejects %s text', async (_label, payload) => {
    const res = await post(payload);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'bad_request', issues: expect.any(Array) });
});

it('rejects form-encoded intake', async () => {
    const res = await fetch(`${base}/agents/example/runs`, {
        method: 'POST',
        headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/x-www-form-urlencoded' },
        body: 'text=one',
    });
    expect(res.status).toBe(415);
});

it('completes a REST run with a stored tool result and deduplicates retries', async () => {
    const response = await post({ text: 'one two three' });
    expect(response.status).toBe(202);
    const { runId } = await response.json() as { runId: string };
    expect((await fetch(`${base}/runs/${runId}`)).status).toBe(401);
    const retry = await post({ text: 'one two three' });
    expect(retry.status).toBe(202);
    expect(await retry.json()).toMatchObject({ runId, deduplicated: true });
    await vi.waitFor(async () => {
        const res = await fetch(`${base}/runs/${runId}`, { headers: { authorization: `Bearer ${TOKEN}` } });
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({
            id: runId,
            status: 'completed',
            output: 'Three words.',
            steps: expect.arrayContaining([
                expect.objectContaining({
                    kind: 'tool',
                    name: 'count_words',
                    output: { words: 3 },
                }),
            ]),
        });
    }, { timeout: 2_000 });
});

it('serves the summary of a run through the controller of the summaries module', async () => {
    const { runId } = await (await post({ text: 'one two three' })).json() as { runId: string };
    const get = (id: string, token?: string) => fetch(`${base}/summaries/${id}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });

    expect((await get(runId)).status).toBe(401);
    expect((await get(runId, WEAK_TOKEN)).status).toBe(403);
    // the same answer for a run that does not exist
    expect((await get('unknown', WEAK_TOKEN)).status).toBe(403);
    const missing = await get('unknown', TOKEN);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'not_found' });

    await vi.waitFor(async () => {
        const res = await get(runId, TOKEN);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            runId,
            status: 'completed',
            summary: 'Three words.',
        });
    }, { timeout: 2_000 });
});
