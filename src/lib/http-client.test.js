import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_EXPIRED_HEADER, installSessionGuard, requestJson } from './http-client.js';

describe('requestJson', () => {
	test('returns parsed JSON for successful responses and sends JSON bodies', async () => {
		let init;
		const result = await requestJson('/x', {
			method: 'POST',
			body: { a: 1 },
			fetchImpl: async (_url, options) => {
				init = options;
				return Response.json({ ok: 1 }, { status: 201 });
			}
		});
		assert.deepEqual(result, { ok: true, status: 201, data: { ok: 1 } });
		assert.equal(init.headers['Content-Type'], 'application/json');
		assert.equal(init.body, '{"a":1}');
	});

	test('flags 401 responses as unauthorized with a re-login message', async () => {
		const result = await requestJson('/x', { fetchImpl: async () => Response.json({}, { status: 401 }) });
		assert.equal(result.ok, false);
		assert.equal(result.unauthorized, true);
		assert.match(result.message, /Sitzung ist abgelaufen/);
	});

	test('prefers the server message for other errors', async () => {
		const result = await requestJson('/x', { fetchImpl: async () => Response.json({ message: 'Zu gross' }, { status: 413 }) });
		assert.deepEqual({ status: result.status, message: result.message, unauthorized: result.unauthorized }, { status: 413, message: 'Zu gross', unauthorized: false });
	});

	test('aborts hanging requests after the timeout and reports it', async () => {
		let aborted = false;
		const result = await requestJson('/slow', {
			timeoutMs: 20,
			fetchImpl: (_url, { signal }) =>
				new Promise((_resolve, reject) => {
					signal.addEventListener('abort', () => {
						aborted = true;
						reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
					});
				})
		});
		assert.equal(aborted, true);
		assert.equal(result.ok, false);
		assert.equal(result.timedOut, true);
		assert.equal(result.status, 408);
	});

	test('reports network failures without throwing', async () => {
		const result = await requestJson('/x', {
			fetchImpl: async () => {
				throw new TypeError('fetch failed');
			}
		});
		assert.deepEqual({ ok: result.ok, status: result.status, timedOut: result.timedOut }, { ok: false, status: 0, timedOut: false });
	});
});

describe('installSessionGuard', () => {
	test('triggers the re-login once when a response carries the session-expired header', async () => {
		const win = { fetch: async () => new Response('{}', { headers: { [SESSION_EXPIRED_HEADER]: '1' } }) };
		let expired = 0;
		const restore = installSessionGuard(win, () => (expired += 1));
		await win.fetch('/a');
		await win.fetch('/b');
		assert.equal(expired, 1);
		restore();
		assert.equal(typeof win.fetch, 'function');
	});

	test('leaves normal responses untouched and restores the original fetch', async () => {
		const original = async () => new Response('ok');
		const win = { fetch: original };
		let expired = 0;
		const restore = installSessionGuard(win, () => (expired += 1));
		assert.equal(await (await win.fetch('/a')).text(), 'ok');
		assert.equal(expired, 0);
		restore();
		assert.equal(win.fetch, original);
	});
});