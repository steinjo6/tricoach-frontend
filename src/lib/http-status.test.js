import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { describeHttpStatus } from './http-status.js';

describe('describeHttpStatus', () => {
	test('gives German titles and hints for the expected error states', () => {
		for (const status of [401, 403, 404, 409, 500, 503]) {
			const state = describeHttpStatus(status);
			assert.equal(state.status, status);
			assert.ok(state.title && state.hint);
		}
		assert.equal(describeHttpStatus(403).title, 'Keine Berechtigung');
	});

	test('falls back for other client, server and unknown codes', () => {
		assert.equal(describeHttpStatus(502).title, 'Serverfehler');
		assert.equal(describeHttpStatus(422).title, 'Anfrage nicht möglich');
		assert.equal(describeHttpStatus(null).title, 'Unbekannter Fehler');
	});
});
