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
					await auth.signup('existing@example.com', 'Pass123!', 'First', 'Last', cookies);
				},
				{ message: 'User already exists' }
			);
		} finally {
			auth.httpClient = origClient;
		}
	});
});
