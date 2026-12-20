import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from './+server.js';

test('redirects the legacy races route to dashboard management', async () => {
	assert.throws(
		() => GET(),
		(error) => error.status === 308 && error.location === '/dashboard'
	);
});
