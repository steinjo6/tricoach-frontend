import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'test-token' };

describe('coaching requests route', () => {
	test('loads only the requested status from the coaching API', async () => {
		const fetch = mock.fn(async (url, options) => {
			assert.match(url, /\/api\/coaching\/requests\?status=ACCEPTED$/);
			assert.equal(options.headers.Authorization, 'Bearer test-token');
			return Response.json({ content: [{ id: 'r1', status: 'ACCEPTED' }] });
		});
		const result = await load({
			url: new URL('http://localhost/coaching?status=ACCEPTED'),
			fetch,
			cookies,
			locals: { isCoach: true, isAthlete: false }
		});
		assert.equal(result.requests[0].id, 'r1');
		assert.equal(result.status, 'ACCEPTED');
	});

	test('does not send a request for users without an allowed role', async () => {
		await assert.rejects(
			load({
				url: new URL('http://localhost/coaching'),
				fetch: mock.fn(),
				cookies,
				locals: { isCoach: false, isAthlete: false }
			}),
			(error) => error.status === 303 && error.location === '/dashboard'
		);
	});

	test('reports API conflict details for a duplicate request', async () => {
		const request = { formData: async () => new Map([['coachId', 'coach-1']]) };
		const result = await actions.request({
			request,
			fetch: async () => new Response(JSON.stringify({ detail: 'Eine Anfrage besteht bereits.' }), { status: 409 }),
			cookies,
			locals: { isAuthenticated: true, isAthlete: true }
		});
		assert.equal(result.status, 409);
		assert.equal(result.data.message, 'Eine Anfrage besteht bereits.');
	});

	test('accepts a pending request through the action endpoint', async () => {
		const request = { formData: async () => new Map([['requestId', 'request/1']]) };
		const fetch = mock.fn(async (url, options) => {
			assert.match(url, /\/api\/coaching\/requests\/request%2F1\/accept$/);
			assert.equal(options.method, 'POST');
			return new Response(null, { status: 204 });
		});
		const result = await actions.accept({
			request,
			fetch,
			cookies,
			locals: { isAuthenticated: true, isCoach: true, isAthlete: false }
		});
		assert.equal(result.success, true);
	});
});
