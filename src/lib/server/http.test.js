import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	CHAT_BACKEND_TIMEOUT_MS,
	DEFAULT_BACKEND_TIMEOUT_MS,
	UPLOAD_BACKEND_TIMEOUT_MS,
	backendTimeoutMs,
	fetchWithTimeout,
	isDocumentRequest
} from './http.js';

describe('backend timeouts', () => {
	test('picks longer limits for chat and uploads than for normal queries', () => {
		assert.equal(backendTimeoutMs(new Request('http://b/api/workout')), DEFAULT_BACKEND_TIMEOUT_MS);
		assert.equal(backendTimeoutMs(new Request('http://b/api/chat', { method: 'POST', body: '{}' })), CHAT_BACKEND_TIMEOUT_MS);
		const form = new FormData();
		form.append('file', new Blob(['x']), 'a.gpx');
		assert.equal(backendTimeoutMs(new Request('http://b/api/workout/1/gpx', { method: 'POST', body: form })), UPLOAD_BACKEND_TIMEOUT_MS);
	});

	test('aborts a hanging backend request after the timeout', async () => {
		let aborted = false;
		await assert.rejects(
			fetchWithTimeout(
				(request) =>
					new Promise((_resolve, reject) => {
						request.signal.addEventListener('abort', () => {
							aborted = true;
							reject(request.signal.reason);
						});
					}),
				new Request('http://b/api/workout'),
				20
			),
			(error) => error.name === 'TimeoutError'
		);
		assert.equal(aborted, true);
	});

	test('passes responses through and keeps request bodies intact', async () => {
		const request = new Request('http://b/api/workout', { method: 'POST', body: JSON.stringify({ a: 1 }), headers: { 'content-type': 'application/json' } });
		const response = await fetchWithTimeout(async (outgoing) => Response.json(await outgoing.json()), request, 1000);
		assert.deepEqual(await response.json(), { a: 1 });
	});

	test('propagates an abort of the original request', async () => {
		const controller = new AbortController();
		const request = new Request('http://b/api/workout', { signal: controller.signal });
		const pending = fetchWithTimeout((outgoing) => new Promise((_resolve, reject) => outgoing.signal.addEventListener('abort', () => reject(new Error('cancelled')))), request, 5000);
		controller.abort();
		await assert.rejects(pending, /cancelled/);
	});
});

describe('isDocumentRequest', () => {
	const event = (headers, isDataRequest = false) => ({ isDataRequest, request: new Request('http://app/x', { headers }) });
	test('detects HTML documents but not data requests or enhanced form posts', () => {
		assert.equal(isDocumentRequest(event({ accept: 'text/html,application/xhtml+xml' })), true);
		assert.equal(isDocumentRequest(event({ accept: 'text/html' }, true)), false);
		assert.equal(isDocumentRequest(event({ accept: 'text/html', 'x-sveltekit-action': 'true' })), false);
		assert.equal(isDocumentRequest(event({ accept: 'application/json' })), false);
	});
});