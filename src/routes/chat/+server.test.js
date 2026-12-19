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

	test('returns 401 error when not authenticated', async () => {
		const request = {
			json: async () => ({ message: 'Hallo' })
		};
		const cookies = createMockCookies(null);

		await assert.rejects(
			async () => {
				await POST({ request, cookies, fetch: mock.fn() });
			},
			(err) => {
				assert.equal(err.status, 401);
				assert.ok(err.message.includes('Nicht authentifiziert'));
				return true;
			}
		);
	});

	test('returns 400 error when message is empty or whitespace', async () => {
		const request = {
			json: async () => ({ message: '   ' })
		};
		const cookies = createMockCookies('mock-token');

		await assert.rejects(
			async () => {
				await POST({ request, cookies, fetch: mock.fn() });
			},
			(err) => {
				assert.equal(err.status, 400);
				assert.ok(err.message.includes('Die Nachricht darf nicht leer sein'));
				return true;
			}
		);
	});

	test('returns a clear 400 for malformed or missing chat message payloads', async () => {
		for (const request of [{ json: async () => ({}) }, { json: async () => { throw new SyntaxError('invalid'); } }]) {
			await assert.rejects(
				POST({ request, cookies: createMockCookies('mock-token'), fetch: mock.fn() }),
				(error) => error.status === 400
			);
		}
	});

	test('forwards chat message to backend and returns reply JSON', async () => {
		const request = {
			json: async () => ({ message: 'Planung für Triathlon' })
		};
		const cookies = createMockCookies('mock-jwt-token');

		const mockFetch = mock.fn(async (url, opts) => {
			assert.ok(url.endsWith('/api/chat'));
			assert.equal(opts.method, 'POST');
			assert.equal(opts.headers.Authorization, 'Bearer mock-jwt-token');
			assert.equal(JSON.parse(opts.body).message, 'Planung für Triathlon');

			return {
				ok: true,
				status: 200,
				text: async () => JSON.stringify({ reply: 'Hier ist dein Trainingsplan.' })
			};
		});

		const res = await POST({ request, cookies, fetch: mockFetch });
		assert.equal(res.status, 200);
		const data = await res.json();
		assert.equal(data.reply, 'Hier ist dein Trainingsplan.');
	});

	test('handles backend error response properly', async () => {
		const request = {
			json: async () => ({ message: 'Test message' })
		};
		const cookies = createMockCookies('mock-jwt-token');

		const mockFetch = mock.fn(async () => ({
			ok: false,
			status: 502,
			text: async () => 'Bad Gateway'
		}));

		await assert.rejects(
			async () => {
				await POST({ request, cookies, fetch: mockFetch });
			},
			(err) => {
				assert.equal(err.status, 502);
				assert.ok(err.message.includes('Bad Gateway'));
				return true;
			}
		);
	});

	test('surfaces ProblemDetail messages for backend service errors', async () => {
		await assert.rejects(
			POST({
				request: { json: async () => ({ message: 'Hello' }) },
				cookies: createMockCookies('mock-token'),
				fetch: async () => new Response(JSON.stringify({ detail: 'Chat-Balance momentan nicht verfügbar.' }), { status: 503 })
			}),
			(error) => error.status === 503 && error.message === 'Chat-Balance momentan nicht verfügbar.'
		);
	});

	test('returns a retryable service error when the backend cannot be reached', async () => {
		await assert.rejects(
			POST({
				request: { json: async () => ({ message: 'Hello' }) },
				cookies: createMockCookies('mock-token'),
				fetch: async () => { throw new TypeError('fetch failed'); }
			}),
			(error) => error.status === 503 && /Bitte versuche es erneut/.test(error.message)
		);
	});
});
