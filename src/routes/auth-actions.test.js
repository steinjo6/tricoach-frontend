import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { actions as loginActions } from './login/+page.server.js';
import { actions as signupActions } from './signup/+page.server.js';
import auth from '#lib/server/auth.service.js';

describe('auth routes server actions test suite', () => {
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

	describe('login action', () => {
		test('redirects to /dashboard on successful login', async () => {
			const cookies = createMockCookies();
			const origLogin = auth.login;
			auth.login = mock.fn(async () => ({ success: true }));

			const formData = new Map([
				['email', 'user@tricoach.ch'],
				['password', 'SecretPass123!']
			]);

			const request = {
				formData: async () => formData
			};

			try {
				await assert.rejects(
					async () => {
						await loginActions.default({ request, cookies });
					},
					(err) => {
						assert.equal(err.status, 303);
						assert.equal(err.location, '/dashboard');
						return true;
					}
				);
			} finally {
				auth.login = origLogin;
			}
		});

		test('returns fail(400) on auth failure without exposing secret details', async () => {
			const cookies = createMockCookies();
			const origLogin = auth.login;
			auth.login = mock.fn(async () => {
				throw new Error('Invalid credentials');
			});

			const formData = new Map([
				['email', 'user@tricoach.ch'],
				['password', 'WrongPassword']
			]);

			const request = {
				formData: async () => formData
			};

			try {
				const res = await loginActions.default({ request, cookies });
				assert.equal(res.status, 400);
				assert.equal(res.data.error, 'Anmeldung fehlgeschlagen. Bitte prüfe E-Mail und Passwort.');
			} finally {
				auth.login = origLogin;
			}
		});
	});

	describe('signup action', () => {
		test('redirects to / on successful signup', async () => {
			const cookies = createMockCookies();
			const origSignup = auth.signup;
			auth.signup = mock.fn(async () => ({ success: true }));

			const formData = new Map([
				['email', 'newuser@tricoach.ch'],
				['password', 'SecretPass123!'],
				['firstName', 'Max'],
				['lastName', 'Muster'],
				['role', 'ATHLETE']
			]);

			const request = {
				formData: async () => formData
			};

			try {
				await assert.rejects(
					async () => {
						await signupActions.signup({ request, cookies });
					},
					(err) => {
						assert.equal(err.status, 303);
						assert.equal(err.location, '/');
						return true;
					}
				);
			} finally {
				auth.signup = origSignup;
			}
		});

		test('returns fail(400) on signup failure', async () => {
			const cookies = createMockCookies();
			const origSignup = auth.signup;
			auth.signup = mock.fn(async () => {
				throw new Error('Email exists');
			});

			const formData = new Map([
				['email', 'existing@tricoach.ch'],
				['password', 'SecretPass123!'],
				['firstName', 'Max'],
				['lastName', 'Muster'],
				['role', 'ATHLETE']
			]);

			const request = {
				formData: async () => formData
			};

			try {
				const res = await signupActions.signup({ request, cookies });
				assert.equal(res.status, 400);
				assert.equal(
					res.data.error,
					'Registrierung fehlgeschlagen. Bitte prüfe deine Angaben und versuche es erneut.'
				);
			} finally {
				auth.signup = origSignup;
			}
		});

		test('requires first and last name on the server and never calls Auth0 without them', async () => {
			const origSignup = auth.signup;
			auth.signup = mock.fn(async () => ({ success: true }));
			try {
				for (const [firstName, lastName, field] of [['', 'Muster', 'firstName'], ['Max', '   ', 'lastName']]) {
					const result = await signupActions.signup({
						request: {
							formData: async () => new Map([
								['email', 'new@tricoach.ch'],
								['password', 'SecretPass123!'],
								['firstName', firstName],
								['lastName', lastName],
								['role', 'COACH']
							])
						},
						cookies: createMockCookies()
					});
					assert.equal(result.status, 400);
					assert.ok(result.data.fieldErrors[field]);
					assert.equal(result.data.values.email, 'new@tricoach.ch');
					assert.equal('password' in result.data.values, false);
				}
				assert.equal(auth.signup.mock.calls.length, 0);
			} finally {
				auth.signup = origSignup;
			}
		});

		test('rejects roles outside the coach/athlete contract', async () => {
			const request = {
				formData: async () => new Map([
					['email', 'admin@tricoach.ch'],
					['password', 'SecretPass123!'],
					['role', 'ADMIN']
				])
			};
			const result = await signupActions.signup({ request, cookies: createMockCookies() });
			assert.equal(result.status, 400);
			assert.match(result.data.error, /Coach oder Athlete/);
		});
	});
});
