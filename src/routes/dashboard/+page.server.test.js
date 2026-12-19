import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './+page.server.js';

const cookies = { get: () => 'test-token' };

describe('dashboard page load', () => {
	test('limits a coach dashboard to accepted-athlete scope and the selected week', async () => {
		const requestedUrls = [];
		const fetch = mock.fn(async (url) => {
			requestedUrls.push(String(url));
			if (String(url).includes('/api/workout?')) {
				return Response.json({ content: [{ id: 'w1', athleteId: 'a1' }] });
			}
			if (String(url).includes('/api/athlete?')) {
				return Response.json({ content: [{ id: 'a1', name: 'Alex Athlete' }] });
			}
			if (String(url).includes('/api/workout/kpis')) return Response.json({ totalWorkouts: 2 });
			if (String(url).includes('/api/workout/stats/weekly')) return Response.json([]);
			return Response.json({ content: [] });
		});

		const result = await load({
			url: new URL('http://localhost/dashboard?weekOffset=-1'),
			fetch,
			cookies,
			locals: { isCoach: true }
		});

		const workoutsUrl = requestedUrls.find((url) => url.includes('/api/workout?'));
		assert.match(workoutsUrl, /scope=ATHLETES/);
		assert.match(workoutsUrl, /from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);
		assert.equal(result.athletes[0].name, 'Alex Athlete');
		assert.equal(result.weekOffset, -1);
		assert.equal(result.isCoach, true);
		assert.equal(requestedUrls.some((url) => url.includes('onlyMine=false')), false);
	});

	test('shows backend ProblemDetail details instead of an opaque dashboard error', async () => {
		const fetch = async (url) => {
			if (String(url).includes('/api/workout/kpis')) {
				return new Response(JSON.stringify({ detail: 'Datenbankzugriff fehlgeschlagen.' }), { status: 503 });
			}
			if (String(url).includes('/api/workout?')) return Response.json({ content: [] });
			return Response.json({ content: [] });
		};
		const result = await load({
			url: new URL('http://localhost/dashboard'),
			fetch,
			cookies,
			locals: { isCoach: false }
		});
		assert.equal(result.error, 'Datenbankzugriff fehlgeschlagen.');
	});

	test('loads the full month grid range with completed workouts and GPX comparisons', async () => {
		const requestedUrls = [];
		const fetch = async (url) => {
			const target = String(url);
			requestedUrls.push(target);
			if (target.includes('/api/workout?')) {
				return Response.json({
					content: [
						{ id: 'w1', athleteId: 'a1', workoutState: 'COMPLETED_WITH_GPX', scheduledDate: '2026-06-18' },
						{ id: 'w2', athleteId: 'a1', workoutState: 'PLANNED', scheduledDate: '2026-06-19' }
					]
				});
			}
			if (target.includes('/api/completedworkout')) {
				return Response.json({ content: [{ id: 'c1', workoutId: 'w1', actualDistanceKm: 10 }] });
			}
			if (target.endsWith('/api/workout/w1/comparison')) return Response.json({ status: 'COMPLIANT' });
			return Response.json({ content: [] });
		};
		const result = await load({
			url: new URL('http://localhost/dashboard?view=month&month=2026-06'),
			fetch,
			cookies,
			locals: { isCoach: false, isAthlete: true }
		});

		assert.equal(result.view, 'month');
		assert.equal(result.monthRange.label, 'Juni 2026');
		assert.equal(result.from, '2026-06-01');
		assert.equal(result.to, '2026-07-05');
		assert.match(requestedUrls.find((url) => url.includes('/api/workout?')), /scope=OWN&from=2026-06-01&to=2026-07-05/);
		assert.equal(result.completedByWorkoutId.w1.id, 'c1');
		assert.equal(result.comparisonByWorkoutId.w1.status, 'COMPLIANT');
		assert.equal(requestedUrls.some((url) => url.endsWith('/api/workout/w2/comparison')), false);
	});

	test('falls back to the week view for unknown view and month parameters', async () => {
		const result = await load({
			url: new URL('http://localhost/dashboard?view=agenda&month=nope'),
			fetch: async () => Response.json({ content: [] }),
			cookies,
			locals: { isCoach: false }
		});
		assert.equal(result.view, 'week');
		assert.match(result.monthRange.month, /^\d{4}-\d{2}$/);
	});

	test('exposes the same scope-guarded workout actions for the calendar modal', async () => {
		const { actions } = await import('./+page.server.js');
		const result = await actions.deleteCompletedWorkout({
			request: { formData: async () => new Map([['completedId', 'c1']]) },
			fetch: async () => { throw new Error('must not be called'); },
			cookies,
			locals: { isAuthenticated: false }
		});
		assert.equal(result.status, 401);
	});});
