import { describe, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { POST } from './+server.js';

const draft = {
	title: 'Intervalllauf',
	description: 'Einlaufen 15 Minuten.\n4 × 5 Minuten an der Schwelle, dazwischen 2 Minuten locker.\nAuslaufen 10 Minuten.',
	sportType: 'RUN',
	durationMinutes: 55,
	distanceKm: 9,
	scheduledDate: '2026-06-22'
};

describe('workouts create endpoint', () => {
	test('forwards the full KI description to the authenticated backend request', async () => {
		let requestUrl = '';
		let options;
		const response = await POST({
			request: { json: async () => draft },
			fetch: async (url, init) => {
				requestUrl = String(url);
				options = init;
				return Response.json({ id: 'workout-1', ...draft }, { status: 201 });
			},
			cookies: { get: () => 'test-token' },
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false }
		});

		assert.equal(response.status, 201);
		assert.match(requestUrl, /\/api\/workout\/me$/);
		assert.equal(options.method, 'POST');
		assert.equal(options.headers.Authorization, 'Bearer test-token');
		assert.equal(JSON.parse(options.body).description, draft.description);
		assert.equal((await response.json()).id, 'workout-1');
	});

	test('rejects unauthenticated requests and invalid drafts before contacting the backend', async () => {
		const fetch = mock.fn();
		const base = {
			request: { json: async () => draft },
			fetch,
			cookies: { get: () => 'test-token' },
			locals: { isAuthenticated: false, isAthlete: false, isCoach: false }
		};
		const unauthenticated = await POST(base);
		assert.equal(unauthenticated.status, 401);

		const invalid = await POST({
			...base,
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false },
			request: { json: async () => ({ ...draft, description: 'x'.repeat(10_001) }) }
		});
		assert.equal(invalid.status, 400);
		assert.equal(fetch.mock.calls.length, 0);
	});

	test('preserves backend problem details', async () => {
		const response = await POST({
			request: { json: async () => draft },
			fetch: async () => new Response(JSON.stringify({ detail: 'Einheit konnte nicht gespeichert werden.' }), { status: 503 }),
			cookies: { get: () => 'test-token' },
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false }
		});

		assert.equal(response.status, 503);
		assert.equal((await response.json()).message, 'Einheit konnte nicht gespeichert werden.');
	});
});
