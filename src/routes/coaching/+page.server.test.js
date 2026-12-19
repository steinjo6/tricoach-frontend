import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'test-token' };
const form = (entries) => ({ formData: async () => new Map(entries) });
const coachLocals = { isAuthenticated: true, isCoach: true, isAthlete: false, user: { email: 'coach@tricoach.ch' } };
const athleteLocals = { isAuthenticated: true, isCoach: false, isAthlete: true, user: { email: 'jamie@tricoach.ch' } };

describe('coaching requests load', () => {
	test('loads all requests, keeps the status filter for the view and builds a week summary', async () => {
		const urls = [];
		const fetch = mock.fn(async (url, options) => {
			const target = String(url);
			urls.push(target);
			assert.equal(options.headers.Authorization, 'Bearer test-token');
			if (target.endsWith('/api/coaching/requests')) {
				return Response.json({ content: [{ id: 'r1', status: 'ACCEPTED', athleteId: 'a1' }] });
			}
			if (target.includes('/api/workout?')) {
				return Response.json({ content: [{ id: 'w1', athleteId: 'a1', distanceKm: 10 }] });
			}
			if (target.includes('/api/athlete?')) return Response.json({ content: [{ id: 'a1', name: 'Jamie' }] });
			return Response.json({ content: [{ workoutId: 'w1', actualDistanceKm: 9, actualDurationMinutes: 50, rpe: 6 }] });
		});
		const result = await load({
			url: new URL('http://localhost/coaching?status=ACCEPTED&invite=%20coach%40tricoach.ch%20'),
			fetch,
			cookies,
			locals: coachLocals
		});
		assert.equal(result.requests[0].id, 'r1');
		assert.equal(result.status, 'ACCEPTED');
		assert.equal(result.invite, 'coach@tricoach.ch');
		assert.equal(result.me.email, 'coach@tricoach.ch');
		assert.match(urls.find((url) => url.includes('/api/workout?')), /scope=ATHLETES/);
		assert.equal(result.summary.rows[0].athlete, 'Jamie');
		assert.equal(result.summary.rows[0].completed, 1);
	});

	test('does not send a request for users without an allowed role', async () => {
		await assert.rejects(
			load({ url: new URL('http://localhost/coaching'), fetch: mock.fn(), cookies, locals: { isCoach: false, isAthlete: false } }),
			(error) => error.status === 303 && error.location === '/dashboard'
		);
	});

	test('reports ProblemDetail and status when the list cannot be loaded', async () => {
		const fetch = async (url) =>
			String(url).endsWith('/api/coaching/requests')
				? new Response(JSON.stringify({ detail: 'Nicht erlaubt.' }), { status: 403 })
				: Response.json({ content: [] });
		const result = await load({ url: new URL('http://localhost/coaching'), fetch, cookies, locals: athleteLocals });
		assert.equal(result.loadError, 'Nicht erlaubt.');
		assert.equal(result.loadStatus, 403);
		assert.deepEqual(result.requests, []);
	});

	test('treats unreachable backends as 503', async () => {
		const result = await load({
			url: new URL('http://localhost/coaching'),
			fetch: async () => { throw new TypeError('fetch failed'); },
			cookies,
			locals: athleteLocals
		});
		assert.equal(result.loadStatus, 503);
		assert.equal(result.summary.unavailable, true);
	});
});

describe('coaching request actions', () => {
	test('coach sends a request by athlete e-mail', async () => {
		const fetch = mock.fn(async (url, options) => {
			assert.match(url, /\/api\/coaching\/requests$/);
			assert.equal(options.method, 'POST');
			assert.deepEqual(JSON.parse(options.body), { athleteEmail: 'jamie@tricoach.ch', message: 'Hallo' });
			return Response.json({ id: 'r1' }, { status: 201 });
		});
		const result = await actions.request({
			request: form([['target', 'Jamie@Tricoach.ch'], ['message', 'Hallo']]),
			fetch,
			cookies,
			locals: coachLocals
		});
		assert.equal(result.success, true);
		assert.equal(result.message, 'Verbindungsanfrage wurde gesendet.');
	});

	test('athlete sends a request in the opposite direction to the coach e-mail', async () => {
		const fetch = mock.fn(async (url, options) => {
			assert.deepEqual(JSON.parse(options.body), { coachEmail: 'coach@tricoach.ch', direction: 'ATHLETE_TO_COACH' });
			return Response.json({ id: 'r2' }, { status: 201 });
		});
		const result = await actions.request({ request: form([['target', 'coach@tricoach.ch']]), fetch, cookies, locals: athleteLocals });
		assert.equal(result.success, true);
	});

	test('makes an idempotent duplicate visible instead of reporting a new request', async () => {
		const result = await actions.request({
			request: form([['target', 'jamie@tricoach.ch']]),
			fetch: async () => Response.json({ id: 'r1' }, { status: 200 }),
			cookies,
			locals: coachLocals
		});
		assert.equal(result.success, true);
		assert.match(result.message, /bereits eine offene Anfrage/);
	});

	test('shows ProblemDetail and a hint for 403, 404 and 409 conflicts', async () => {
		for (const [status, detail, hint] of [
			[403, 'Nur Coaches dürfen Coaching-Anfragen senden.', /Keine Berechtigung/],
			[404, 'Athlet nicht gefunden.', /ungültige ID/],
			[409, 'Der Athlet wird bereits von dir betreut.', /bereits verknüpft/]
		]) {
			const result = await actions.request({
				request: form([['target', 'jamie@tricoach.ch']]),
				fetch: async () => new Response(JSON.stringify({ detail }), { status }),
				cookies,
				locals: coachLocals
			});
			assert.equal(result.status, status);
			assert.equal(result.data.message, detail);
			assert.match(result.data.hint, hint);
		}
	});

	test('validates targets locally without calling the backend', async () => {
		const fetch = mock.fn();
		const empty = await actions.request({ request: form([['target', '  ']]), fetch, cookies, locals: coachLocals });
		const self = await actions.request({ request: form([['target', 'COACH@tricoach.ch']]), fetch, cookies, locals: coachLocals });
		const notEmail = await actions.request({ request: form([['target', 'coach-id']]), fetch, cookies, locals: athleteLocals });
		assert.equal(empty.status, 400);
		assert.match(self.data.message, /dich selbst/);
		assert.equal(notEmail.status, 400);
		assert.equal(fetch.mock.calls.length, 0);
	});

	test('blocks users without coach or athlete role and unauthenticated calls', async () => {
		const fetch = mock.fn();
		for (const locals of [{ isAuthenticated: true }, { isAuthenticated: false, isCoach: true }]) {
			assert.equal((await actions.request({ request: form([['target', 'a@b.ch']]), fetch, cookies, locals })).status, 403);
			assert.equal((await actions.accept({ request: form([['requestId', 'r1']]), fetch, cookies, locals })).status, 403);
		}
		assert.equal(fetch.mock.calls.length, 0);
	});

	test('accepts and declines through PUT as defined by the backend API', async () => {
		for (const [name, verb] of [['accept', 'accept'], ['decline', 'decline']]) {
			const fetch = mock.fn(async (url, options) => {
				assert.match(url, new RegExp(`/api/coaching/requests/request%2F1/${verb}$`));
				assert.equal(options.method, 'PUT');
				return Response.json({ id: 'request/1' });
			});
			const result = await actions[name]({ request: form([['requestId', 'request/1']]), fetch, cookies, locals: athleteLocals });
			assert.equal(result.success, true);
		}
	});

	test('reports already answered requests as 409 and unknown ids as 404', async () => {
		const answered = await actions.accept({
			request: form([['requestId', 'r1']]),
			fetch: async () => new Response(JSON.stringify({ detail: 'Die Anfrage wurde bereits mit DECLINED beantwortet.' }), { status: 409 }),
			cookies,
			locals: athleteLocals
		});
		assert.equal(answered.status, 409);
		assert.match(answered.data.message, /bereits mit DECLINED/);

		const unknown = await actions.decline({
			request: form([['requestId', 'missing']]),
			fetch: async () => new Response('', { status: 404 }),
			cookies,
			locals: athleteLocals
		});
		assert.equal(unknown.status, 404);
		assert.match(unknown.data.hint, /ungültige ID/);
		assert.equal((await actions.accept({ request: form([]), fetch: mock.fn(), cookies, locals: athleteLocals })).status, 400);
	});

	test('withdraws or ends a connection with DELETE and survives an unreachable backend', async () => {
		const deleted = await actions.withdraw({
			request: form([['requestId', 'r1']]),
			fetch: async (url, options) => {
				assert.equal(options.method, 'DELETE');
				return Response.json('DELETED');
			},
			cookies,
			locals: coachLocals
		});
		assert.equal(deleted.success, true);

		const offline = await actions.withdraw({
			request: form([['requestId', 'r1']]),
			fetch: async () => { throw new TypeError('fetch failed'); },
			cookies,
			locals: coachLocals
		});
		assert.equal(offline.status, 503);
	});
});
