import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { handle, handleFetch } from './hooks.server.js';
import { DEFAULT_API_BASE_URL } from '#lib/server/api.js';
import { LOGIN_EXPIRED_URL, SESSION_EXPIRED_HEADER } from '#lib/http-client.js';

describe('hooks.server.js test suite', () => {
	const createMockEvent = ({ pathname, jwt_token, user_info, method = 'GET', contentType = '', accept = 'text/html', isDataRequest = false, fetch }) => {
		const deletedCookies = [];
		const cookies = {
			get(name) {
				if (name === 'jwt_token') return jwt_token;
				if (name === 'user_info') return user_info;
				return undefined;
			},
			delete(name, options) {
				deletedCookies.push({ name, options });
			},
			deletedCookies
		};

		return {
			url: new URL(`http://localhost${pathname}`),
			cookies,
			locals: {},
			fetch,
			isDataRequest,
			request: {
				method,
				headers: {
					get(name) {
						if (name.toLowerCase() === 'content-type') return contentType;
						if (name.toLowerCase() === 'accept') return accept;
						return null;
					},
					has(name) {
						return name.toLowerCase() === 'content-type' ? Boolean(contentType) : false;
					}
				}
			}
		};
	};

	test('allows public routes unauthenticated (e.g. /login)', async () => {
		const event = createMockEvent({ pathname: '/login' });
		const resolve = async (evt) => ({ status: 200, evt });
		const res = await handle({ event, resolve });
		assert.equal(res.status, 200);
		assert.equal(event.locals.isAuthenticated, false);
	});

	test('redirects unauthenticated users on protected routes to /login', async () => {
		const event = createMockEvent({ pathname: '/dashboard' });
		await assert.rejects(
			async () => {
				await handle({ event, resolve: async () => {} });
			},
			(err) => {
				assert.equal(err.status, 303);
				assert.equal(err.location, '/login');
				return true;
			}
		);
	});

	test('returns JSON 401 for unauthenticated non-GET JSON requests', async () => {
		const event = createMockEvent({
			pathname: '/chat',
			method: 'POST',
			contentType: 'application/json'
		});
		const res = await handle({ event, resolve: async () => {} });
		assert.equal(res.status, 401);
		const data = await res.json();
		assert.ok(data.message.includes('Nicht angemeldet'));
	});

	test('populates locals and allows access for authenticated athlete', async () => {
		const event = createMockEvent({
			pathname: '/dashboard',
			jwt_token: 'valid.token',
			user_info: JSON.stringify({ name: 'Max Athlete', user_roles: ['athlete'] })
		});
		const resolve = async (evt) => ({ status: 200, evt });
		const res = await handle({ event, resolve });
		assert.equal(res.status, 200);
		assert.equal(event.locals.isAuthenticated, true);
		assert.equal(event.locals.isAthlete, true);
		assert.equal(event.locals.isCoach, false);
		assert.equal(event.locals.isAdmin, false);
	});

	test('redirects athlete from coach-only /athletes route to /dashboard', async () => {
		const event = createMockEvent({
			pathname: '/athletes',
			jwt_token: 'valid.token',
			user_info: JSON.stringify({ name: 'Max Athlete', user_roles: ['athlete'] })
		});
		await assert.rejects(
			async () => {
				await handle({ event, resolve: async () => {} });
			},
			(err) => {
				assert.equal(err.status, 303);
				assert.equal(err.location, '/dashboard');
				return true;
			}
		);
	});

	test('allows coach on /athletes route', async () => {
		const event = createMockEvent({
			pathname: '/athletes',
			jwt_token: 'valid.token',
			user_info: JSON.stringify({ name: 'Coach Jane', user_roles: ['coach'] })
		});

		test('uses GET /api/user/me when the cookie has only an unsupported role', async () => {
			const event = createMockEvent({
				pathname: '/athletes',
				jwt_token: 'valid.token',
				user_info: JSON.stringify({ user_roles: ['ADMIN'] }),
				fetch: async (url, options) => {
					assert.match(url, /\/api\/user\/me$/);
					assert.equal(options.headers.Authorization, 'Bearer valid.token');
					return Response.json({ role: 'COACH', name: 'Coach Jane' });
				}
			});
			const res = await handle({ event, resolve: async () => ({ status: 200 }) });
			assert.equal(res.status, 200);
			assert.deepEqual(event.locals.roles, ['COACH']);
			assert.equal(event.locals.isCoach, true);
			assert.equal(event.locals.isAthlete, false);
			assert.equal(event.locals.isAdmin, false);
		});

		test('supports authenticated accounts without name claims when resolving a role', async () => {
			const event = createMockEvent({
				pathname: '/dashboard',
				jwt_token: 'valid.token',
				user_info: JSON.stringify({ email: 'athlete@example.test' }),
				fetch: async () => Response.json({ roles: ['ATHLETE'] })
			});
			await handle({ event, resolve: async () => ({ status: 200 }) });
			assert.equal(event.locals.isAuthenticated, true);
			assert.equal(event.locals.isAthlete, true);
		});
		const resolve = async (evt) => ({ status: 200, evt });
		const res = await handle({ event, resolve });
		assert.equal(res.status, 200);
		assert.equal(event.locals.isCoach, true);
	});

	test('handles invalid user_info JSON gracefully', async () => {
		const event = createMockEvent({
			pathname: '/login',
			user_info: '{broken-json'
		});
		const resolve = async (evt) => ({ status: 200, evt });
		const res = await handle({ event, resolve });
		assert.equal(res.status, 200);
		assert.deepEqual(event.locals.user, {});
		assert.equal(event.locals.isAuthenticated, false);
	});

	test('clears expired session cookies and redirects document requests to re-login', async () => {
		const event = createMockEvent({
			pathname: '/dashboard',
			jwt_token: 'expired-token',
			user_info: JSON.stringify({ user_roles: ['ATHLETE'] })
		});
		const response = await handle({
			event,
			resolve: async (evt) => {
				evt.locals.sessionExpired = true;
				return new Response('expired');
			}
		});

		assert.equal(response.status, 303);
		assert.equal(response.headers.get('location'), LOGIN_EXPIRED_URL);
		assert.deepEqual(event.cookies.deletedCookies.map(({ name }) => name), ['jwt_token', 'user_info']);
	});

	test('marks data requests with the session-expired header instead of returning success-shaped data', async () => {
		const event = createMockEvent({
			pathname: '/chat',
			jwt_token: 'expired-token',
			user_info: JSON.stringify({ user_roles: ['ATHLETE'] }),
			accept: 'application/json',
			isDataRequest: true
		});
		const response = await handle({
			event,
			resolve: async (evt) => {
				evt.locals.sessionExpired = true;
				return new Response(JSON.stringify({ reply: 'stale' }), { headers: new Headers() });
			}
		});

		assert.equal(response.status, 200);
		assert.equal(response.headers.get(SESSION_EXPIRED_HEADER), '1');
		assert.deepEqual(event.cookies.deletedCookies.map(({ name }) => name), ['jwt_token', 'user_info']);
	});

	test('handleFetch applies backend timeouts and marks backend 401 responses as expired', async () => {
		const event = { locals: { jwt_token: 'expired-token' } };
		let forwardedRequest;
		const request = new Request(`${DEFAULT_API_BASE_URL}/api/users/me`);
		const response = await handleFetch({
			event,
			request,
			fetch: async (forwarded) => {
				forwardedRequest = forwarded;
				return new Response(null, { status: 401 });
			}
		});

		assert.equal(response.status, 401);
		assert.equal(event.locals.sessionExpired, true);
		assert.ok(forwardedRequest.signal instanceof AbortSignal);
	});
});
