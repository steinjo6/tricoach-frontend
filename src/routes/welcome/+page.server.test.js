import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './+page.server.js';

test('redirects the legacy welcome route to the dashboard', async () => {
	await assert.rejects(
		async () => load(),
		(error) => {
			assert.equal(error.status, 303);
			assert.equal(error.location, '/dashboard');
			return true;
		}
	);
});
