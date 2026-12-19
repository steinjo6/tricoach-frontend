import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actions } from './+page.server.js';

test('logout clears both session cookies before redirecting to the identity provider', async () => {
	const cookiesSet = [];
	const cookies = {
		set(name, value, options) {
			cookiesSet.push({ name, value, options });
		}
	};

	await assert.rejects(
		actions.default({ cookies, url: new URL('https://app.example.test/logout') }),
		(error) => {
			assert.equal(error.status, 303);
			assert.match(error.location, /^https:\/\/dev-test\.auth0\.com\/v2\/logout/);
			assert.match(error.location, /returnTo=https%3A%2F%2Fapp\.example\.test%2F/);
			return true;
		}
	);

	assert.deepEqual(cookiesSet.map(({ name, value, options }) => ({
		name,
		value,
		path: options.path,
		maxAge: options.maxAge
	})), [
		{ name: 'jwt_token', value: '', path: '/', maxAge: 0 },
		{ name: 'user_info', value: '', path: '/', maxAge: 0 }
	]);
});
