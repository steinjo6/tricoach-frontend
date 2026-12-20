import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from './+server.js';

const cookies = { get: () => 'test-token' };
const athleteLocals = { isAuthenticated: true, isAthlete: true, isCoach: false };

describe('coaching messages endpoint', () => {
	test('forwards message history and pagination to the backend', async () => {
		let requestUrl = '';
		let options;
		const response = await GET({
			url: new URL('http://localhost/coaching/messages?requestId=request%2F1&limit=20&cursor=next'),
			fetch: async (url, init) => {
				requestUrl = String(url);
				options = init;
				return Response.json({ items: [], hasMore: false, nextCursor: null });
			},
			cookies,
			locals: athleteLocals
		});

		assert.equal(response.status, 200);
		assert.match(requestUrl, /\/api\/coaching\/requests\/request%2F1\/messages\?limit=20&cursor=next$/);
		assert.equal(options.headers.Authorization, 'Bearer test-token');
	});

	test('sends a validated message to the selected backend thread', async () => {
		let requestUrl = '';
		let options;
		const response = await POST({
			request: { json: async () => ({ requestId: 'request-1', body: 'Hallo Coach' }) },
			fetch: async (url, init) => {
				requestUrl = String(url);
				options = init;
				return Response.json({ id: 'message-1', body: 'Hallo Coach' }, { status: 201 });
			},
			cookies,
			locals: athleteLocals
		});

		assert.equal(response.status, 201);
		assert.match(requestUrl, /\/api\/coaching\/requests\/request-1\/messages$/);
		assert.equal(JSON.parse(options.body).body, 'Hallo Coach');
	});

	test('rejects missing authentication and empty messages without backend calls', async () => {
		let called = false;
		const fetch = async () => { called = true; };
		const unauthenticated = await GET({
			url: new URL('http://localhost/coaching/messages?requestId=request-1'),
			fetch,
			cookies,
			locals: { isAuthenticated: false }
		});
		const empty = await POST({
			request: { json: async () => ({ requestId: 'request-1', body: '   ' }) },
			fetch,
			cookies,
			locals: athleteLocals
		});

		assert.equal(unauthenticated.status, 401);
		assert.equal(empty.status, 400);
		assert.equal(called, false);
	});
});
