import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './+page.server.js';

describe('root route', () => {
	test('redirects authenticated users directly to the dashboard', async () => {
		await assert.rejects(
			async () => load({ locals: { isAuthenticated: true } }),
			(error) => {
				assert.equal(error.status, 303);
				assert.equal(error.location, '/dashboard');
				return true;
			}
		);
	});

	test('keeps the root route available to anonymous users', () => {
		assert.deepEqual(load({ locals: { isAuthenticated: false } }), {});
	});
});
