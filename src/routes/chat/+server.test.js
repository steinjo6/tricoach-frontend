import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { POST } from './+server.js';

describe('chat +server.js test suite', () => {
	const createMockCookies = (token) => ({
		get(name) {
			if (name === 'jwt_token') return token;
			return undefined;
		}
	});
	const chatRequest = (body) => ({ json: async () => body });

	test('returns a 401 problem body when not authenticated', async () => {
		const res = await POST({ request: chatRequest({ message: 'Hallo' }), cookies: createMockCookies(null), fetch: mock.fn() });
		const body = await res.json();
		assert.equal(res.status, 401);
		assert.match(body.message, /Nicht authentifiziert/);
		assert.equal(body.status, 401);
		assert.ok(Date.parse(body.timestamp));
	});

	test('returns 400 when the message is empty, whitespace, missing or malformed', async () => {
		const fetch = mock.fn();
		const requests = [
			chatRequest({ message: '   ' }),
			chatRequest({}),
			{ json: async () => { throw new SyntaxError('invalid'); } }
		];
		for (const request of requests) {
			const res = await POST({ request, cookies: createMockCookies('mock-token'), fetch });
			assert.equal(res.status, 400);
		}
		assert.equal(fetch.mock.calls.length, 0);
	});

	test('forwards the chat message to the backend and returns the reply JSON', async () => {
		const mockFetch = mock.fn(async (url, opts) => {
			assert.ok(url.endsWith('/api/chat'));
			assert.equal(opts.method, 'POST');
			assert.equal(opts.headers.Authorization, 'Bearer mock-jwt-token');
			assert.equal(JSON.parse(opts.body).message, 'Planung für Triathlon');
			assert.ok(opts.signal, 'a timeout signal must be attached');
			return { ok: true, status: 200, text: async () => JSON.stringify({ reply: 'Hier ist dein Trainingsplan.' }) };
		});
		const res = await POST({ request: chatRequest({ message: 'Planung für Triathlon' }), cookies: createMockCookies('mock-jwt-token'), fetch: mockFetch });
		assert.equal(res.status, 200);
		assert.equal((await res.json()).reply, 'Hier ist dein Trainingsplan.');
	});

	test('keeps plain-text backend errors with their status', async () => {
		const res = await POST({
			request: chatRequest({ message: 'Test message' }),
			cookies: createMockCookies('mock-jwt-token'),
			fetch: async () => ({ ok: false, status: 502, text: async () => 'Bad Gateway' })
		});
		const body = await res.json();
		assert.equal(res.status, 502);
		assert.equal(body.message, 'Bad Gateway');
	});

	test('surfaces ProblemDetail title and detail for the technical details view', async () => {
		const res = await POST({
			request: chatRequest({ message: 'Hello' }),
			cookies: createMockCookies('mock-token'),
			fetch: async () =>
				new Response(JSON.stringify({ title: 'AI Service Unavailable', detail: 'Der KI-Dienst ist momentan nicht verfügbar.' }), { status: 503 })
		});
		const body = await res.json();
		assert.equal(res.status, 503);
		assert.equal(body.message, 'Der KI-Dienst ist momentan nicht verfügbar.');
		assert.equal(body.title, 'AI Service Unavailable');
		assert.equal(body.detail, 'Der KI-Dienst ist momentan nicht verfügbar.');
		assert.equal(body.status, 503);
	});

	test('returns a retryable 503 when the backend cannot be reached', async () => {
		const res = await POST({
			request: chatRequest({ message: 'Hello' }),
			cookies: createMockCookies('mock-token'),
			fetch: async () => { throw new TypeError('fetch failed'); }
		});
		const body = await res.json();
		assert.equal(res.status, 503);
		assert.match(body.message, /Bitte versuche es erneut/);
	});

	test('maps a backend timeout to 504 with a timeout hint', async () => {
		const res = await POST({
			request: chatRequest({ message: 'Hello' }),
			cookies: createMockCookies('mock-token'),
			fetch: async () => { throw Object.assign(new Error('timed out'), { name: 'TimeoutError' }); }
		});
		const body = await res.json();
		assert.equal(res.status, 504);
		assert.match(body.message, /Timeout/);
	});
});
