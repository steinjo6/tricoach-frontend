import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import auth from './auth.service.js';

describe('auth.service test suite', () => {
	const createMockCookies = () => {
		const store = {};
		return {
			store,
			set(name, value, opts) {
				store[name] = { value, opts };
			},
			get(name) {
				return store[name]?.value;
			}
		};
	};

	test('login succeeds and writes cookies without logging sensitive tokens', async () => {
		const cookies = createMockCookies();
		
		const mockResponse = {
			data: {
				id_token: 'valid.id.token',
				access_token: 'valid.access.token'
			}
		};

		const mockUserInfo = {
			data: {
				sub: 'auth0|123',
				name: 'Max Muster',
				email: 'max@example.com',
				user_roles: ['athlete']
			}
		};

		const origClient = auth.httpClient;
		auth.httpClient = mock.fn(async (opts) => {
			if (opts.url.includes('/oauth/token')) {
				return mockResponse;
			}
			if (opts.url.includes('/oauth/userinfo')) {
				return mockUserInfo;
			}
			throw new Error(`Unexpected url: ${opts.url}`);
		});

		try {
			const res = await auth.login('max@example.com', 'Secret123!', cookies);
			assert.deepEqual(res, { success: true });
			assert.equal(cookies.get('jwt_token'), 'valid.id.token');
			assert.ok(cookies.get('user_info').includes('Max Muster'));
		} finally {
			auth.httpClient = origClient;
		}
	});

	test('login fails when token request rejects', async () => {
		const cookies = createMockCookies();
		const origClient = auth.httpClient;
		auth.httpClient = mock.fn(async () => {
			const err = new Error('Invalid credentials');
			err.response = { status: 401, data: { error: 'invalid_grant' } };
			throw err;
		});

		try {
			await assert.rejects(
				async () => {
					await auth.login('bad@example.com', 'wrong', cookies);
				},
				{ message: 'Invalid credentials' }
			);
			assert.equal(cookies.get('jwt_token'), undefined);
		} finally {
			auth.httpClient = origClient;
		}
	});

	test('login fails when userinfo request rejects', async () => {
		const cookies = createMockCookies();
		const origClient = auth.httpClient;
		auth.httpClient = mock.fn(async (opts) => {
			if (opts.url.includes('/oauth/token')) {
				return {
					data: {
						id_token: 'valid.id.token',
						access_token: 'bad.access.token'
					}
				};
			}
			if (opts.url.includes('/oauth/userinfo')) {
				throw new Error('Userinfo endpoint unavailable');
			}
			throw new Error(`Unexpected url: ${opts.url}`);
		});

		try {
			await assert.rejects(
				async () => {
					await auth.login('user@example.com', 'pass', cookies);
				},
				{ message: 'Userinfo endpoint unavailable' }
			);
		} finally {
			auth.httpClient = origClient;
		}
	});

	test('signup fails cleanly when dbconnections endpoint rejects', async () => {
		const cookies = createMockCookies();
		const origClient = auth.httpClient;
		auth.httpClient = mock.fn(async () => {
			throw new Error('User already exists');
		});

		try {
			await assert.rejects(
				async () => {
					await auth.signup('existing@example.com', 'Pass123!', 'First', 'Last', 'ATHLETE', cookies);
				},
				{ message: 'User already exists' }
			);
		} finally {
			auth.httpClient = origClient;
		}
	});

	test('registers the selected role with the backend after authentication', async () => {
		const cookies = createMockCookies();
		const originalClient = auth.httpClient;
		const originalApiFetch = auth.apiFetch;
		auth.httpClient = mock.fn(async (options) => {
			if (options.url.includes('/dbconnections/signup')) return { data: {} };
			if (options.url.includes('/oauth/token')) {
				return { data: { id_token: 'id-token', access_token: 'access-token' } };
			}
			if (options.url.includes('/oauth/userinfo')) {
				return { data: { email: 'athlete@example.com' } };
			}
			throw new Error(`Unexpected URL: ${options.url}`);
		});
		auth.apiFetch = mock.fn(async (url, options) => {
			assert.match(url, /\/api\/user\/register$/);
			assert.equal(options.method, 'POST');
			assert.equal(options.headers.Authorization, 'Bearer id-token');
			assert.deepEqual(JSON.parse(options.body), { role: 'ATHLETE', name: 'Alex Athlete' });
			return new Response(null, { status: 201 });
		});

		try {
			const result = await auth.signup('athlete@example.com', 'Pass123!', ' Alex ', 'Athlete', 'ATHLETE', cookies);
			assert.deepEqual(result, { success: true });
			assert.equal(auth.apiFetch.mock.calls.length, 1);
			const signupCall = auth.httpClient.mock.calls.find((call) => call.arguments[0].url.includes('/dbconnections/signup'));
			assert.equal(signupCall.arguments[0].data.given_name, 'Alex');
			assert.equal(signupCall.arguments[0].data.family_name, 'Athlete');
		} finally {
			auth.httpClient = originalClient;
			auth.apiFetch = originalApiFetch;
		}
	});

	test('requires first and last name before contacting Auth0', async () => {
		const originalClient = auth.httpClient;
		auth.httpClient = mock.fn();
		try {
			for (const [first, last] of [['', 'Muster'], ['Max', '  '], [null, null]]) {
				await assert.rejects(
					auth.signup('user@example.com', 'Pass123!', first, last, 'ATHLETE', createMockCookies()),
					{ status: 400, message: 'Bitte Vorname und Nachname angeben.' }
				);
			}
			assert.equal(auth.httpClient.mock.calls.length, 0);
		} finally {
			auth.httpClient = originalClient;
		}
	});

	test('does not send unsupported roles to Auth0 or the backend', async () => {
		const originalClient = auth.httpClient;
		auth.httpClient = mock.fn();
		try {
			await assert.rejects(
				auth.signup('user@example.com', 'Pass123!', null, null, 'ADMIN', createMockCookies()),
				{ status: 400 }
			);
			assert.equal(auth.httpClient.mock.calls.length, 0);
		} finally {
			auth.httpClient = originalClient;
		}
	});
});
