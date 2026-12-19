import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { extractApiErrorMessage, getApiBaseUrl, DEFAULT_API_BASE_URL } from './api.js';
import { DEFAULT_BACKEND_URL } from './config.js';

describe('api.js test suite', () => {
	test('getApiBaseUrl returns DEFAULT_API_BASE_URL by default', () => {
		assert.equal(getApiBaseUrl(), DEFAULT_API_BASE_URL);
		assert.equal(DEFAULT_API_BASE_URL, DEFAULT_BACKEND_URL);
	});

	test('extractApiErrorMessage parses detail from RFC 9457 ProblemDetail', async () => {
		const res = new Response(JSON.stringify({ detail: 'Validation failed for field X' }), {
			status: 400
		});
		const msg = await extractApiErrorMessage(res, 'Fallback');
		assert.equal(msg, 'Validation failed for field X');
	});

	test('extractApiErrorMessage parses message field from JSON', async () => {
		const res = new Response(JSON.stringify({ message: 'Resource not accessible' }), {
			status: 403
		});
		const msg = await extractApiErrorMessage(res, 'Fallback');
		assert.equal(msg, 'Resource not accessible');
	});

	test('extractApiErrorMessage parses title field with status code', async () => {
		const res = new Response(JSON.stringify({ title: 'Bad Request' }), {
			status: 400
		});
		const msg = await extractApiErrorMessage(res, 'Fallback');
		assert.equal(msg, 'Bad Request (400)');
	});

	test('extractApiErrorMessage returns plain text if reasonably short', async () => {
		const res = new Response('Plain text error string', {
			status: 500
		});
		const msg = await extractApiErrorMessage(res, 'Fallback');
		assert.equal(msg, 'Plain text error string');
	});

	test('extractApiErrorMessage handles HTTP status fallbacks without body', async () => {
		const testCases = [
			{ status: 401, expected: 'Nicht autorisiert (401). Bitte erneut einloggen.' },
			{ status: 403, expected: 'Keine Berechtigung für diese Aktion (403).' },
			{ status: 404, expected: 'Eintrag wurde nicht gefunden (404).' },
			{ status: 409, expected: 'Konflikt: Eintrag ist noch verknüpft oder Zustand nicht zulässig (409).' },
			{ status: 400, expected: 'Ungültige Eingabedaten (400).' },
			{ status: 503, expected: 'Der Dienst ist vorübergehend nicht verfügbar. Bitte versuche es erneut (503).' },
			{ status: 500, expected: 'Allgemeiner Serverfehler (500).' }
		];

		for (const tc of testCases) {
			const res = new Response('', { status: tc.status });
			const msg = await extractApiErrorMessage(res, tc.status === 500 ? 'Allgemeiner Serverfehler' : undefined);
			assert.equal(msg, tc.expected);
		}
	});
});
