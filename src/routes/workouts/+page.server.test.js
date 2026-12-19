import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'test-token' };

describe('workouts page server', () => {
	test('loads only the selected coach scope and fetches GPX comparison metrics', async () => {
		let workoutListUrl = '';
		const fetch = mock.fn(async (url) => {
			const target = String(url);
			if (target.includes('/api/workout?')) {
				workoutListUrl = target;
				return Response.json({
					content: [{ id: 'workout-1', workoutState: 'COMPLETED_WITH_GPX' }],
					totalPages: 1
				});
			}
			if (target.endsWith('/api/workout/workout-1/comparison')) {
				return Response.json({ planned: { distanceKm: 10 }, actual: { distanceKm: 10.4 }, status: 'COMPLIANT' });
			}
			return Response.json({ content: [] });
		});

		const result = await load({
			url: new URL('http://localhost/workouts?scope=ATHLETES&athleteId=athlete-1&from=2026-06-15&to=2026-06-21'),
			fetch,
			cookies,
			locals: { isCoach: true, isAthlete: false }
		});

		assert.match(workoutListUrl, /scope=ATHLETES/);
		assert.match(workoutListUrl, /athleteId=athlete-1/);
		assert.match(workoutListUrl, /from=2026-06-15/);
		assert.equal(result.comparisonByWorkoutId['workout-1'].status, 'COMPLIANT');
		assert.equal(result.scope, 'ATHLETES');
	});

	test('ignores athlete scope and athlete ID when requested by an athlete', async () => {
		let workoutListUrl = '';
		const result = await load({
			url: new URL('http://localhost/workouts?scope=ATHLETES&athleteId=other-athlete'),
			fetch: async (url) => {
				if (String(url).includes('/api/workout?')) workoutListUrl = String(url);
				return Response.json({ content: [] });
			},
			cookies,
			locals: { isCoach: false, isAthlete: true }
		});

		assert.match(workoutListUrl, /scope=OWN/);
		assert.doesNotMatch(workoutListUrl, /athleteId/);
		assert.equal(result.scope, 'OWN');
	});

	test('returns backend ProblemDetail details for workout mutation errors', async (t) => {
		for (const status of [400, 403, 404, 409, 503]) {
			await t.test(`preserves detail for HTTP ${status}`, async () => {
				const result = await actions.deleteWorkout({
					request: { formData: async () => new Map([['workoutId', 'workout-1']]) },
					fetch: async () => new Response(JSON.stringify({ detail: `Backend error ${status}` }), { status }),
					cookies,
					locals: { isAuthenticated: true }
				});
				assert.equal(result.status, status);
				assert.equal(result.data.message, `Backend error ${status}`);
			});
		}
	});

	test('blocks unauthenticated workout mutations before calling the backend', async () => {
		let called = false;
		const result = await actions.deleteWorkout({
			request: { formData: async () => new Map([['workoutId', 'workout-1']]) },
			fetch: async () => { called = true; },
			cookies,
			locals: { isAuthenticated: false }
		});

		assert.equal(result.status, 401);
		assert.equal(called, false);
	});

	test('surfaces GPX comparison 404 details for retry', async () => {
		const fetch = async (url) => {
			const target = String(url);
			if (target.includes('/api/workout?')) {
				return Response.json({ content: [{ id: 'workout-2', workoutState: 'COMPLETED_WITH_GPX' }] });
			}
			if (target.endsWith('/api/workout/workout-2/comparison')) {
				return new Response(JSON.stringify({ detail: 'GPX-Auswertung wurde noch nicht erstellt.' }), { status: 404 });
			}
			return Response.json({ content: [] });
		};
		const result = await load({
			url: new URL('http://localhost/workouts'),
			fetch,
			cookies,
			locals: { isCoach: false, isAthlete: true }
		});
		assert.equal(result.comparisonErrorsByWorkoutId['workout-2'], 'GPX-Auswertung wurde noch nicht erstellt.');
	});

	test('displays the backend reason when a GPX upload returns 404', async () => {
		const file = new File(['<gpx/>'], 'track.gpx', { type: 'application/gpx+xml' });
		const request = {
			formData: async () => new Map([
				['workoutId', 'workout-404'],
				['file', file]
			])
		};
		const result = await actions.uploadGpx({
			request,
			fetch: async () => new Response(JSON.stringify({ detail: 'Einheit wurde nicht gefunden.' }), { status: 404 }),
			cookies,
			locals: { isAuthenticated: true }
		});
		assert.equal(result.status, 404);
		assert.equal(result.data.message, 'Einheit wurde nicht gefunden.');
	});
});
