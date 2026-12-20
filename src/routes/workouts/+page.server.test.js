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
				workoutListUrl ||= target;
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

	test('uploads a spontaneous GPX directly to the backend and preserves automatic sport detection', async () => {
		const file = new File(['<gpx/>'], 'track.gpx', { type: 'application/gpx+xml' });
		let requestUrl = '';
		let requestOptions;
		const result = await actions.uploadSpontaneousGpx({
			request: {
				formData: async () => new Map([
					['file', file],
					['sportType', '']
				])
			},
			fetch: async (url, options) => {
				requestUrl = String(url);
				requestOptions = options;
				return Response.json({ id: 'completed-1', workoutId: 'workout-1' }, { status: 201 });
			},
			cookies,
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false }
		});

		assert.match(requestUrl, /\/api\/workout\/me\/gpx$/);
		assert.equal(requestOptions.method, 'POST');
		assert.equal(requestOptions.headers.Authorization, 'Bearer test-token');
		assert.ok(requestOptions.body instanceof FormData);
		assert.equal(requestOptions.body.get('file').name, 'track.gpx');
		assert.equal(requestOptions.body.get('sportType'), null);
		assert.equal(result.success, true);
		assert.equal(result.workoutId, 'workout-1');
	});

	test('rejects invalid spontaneous GPX uploads before contacting the backend', async () => {
		const fetch = mock.fn();
		const result = await actions.uploadSpontaneousGpx({
			request: {
				formData: async () => new Map([
					['file', new File(['bad xml'], 'track.gpx', { type: 'application/gpx+xml' })],
					['sportType', 'RUN']
				])
			},
			fetch,
			cookies,
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false }
		});

		assert.equal(result.status, 400);
		assert.match(result.data.message, /fehlerhaftes XML/i);
		assert.equal(fetch.mock.calls.length, 0);
	});

	test('returns the spontaneous GPX endpoint error without creating a fallback workout', async () => {
		const file = new File(['<gpx/>'], 'track.gpx', { type: 'application/gpx+xml' });
		const fetch = mock.fn(async () => new Response(JSON.stringify({ detail: 'GPX not accepted.' }), { status: 422 }));
		const result = await actions.uploadSpontaneousGpx({
			request: {
				formData: async () => new Map([['file', file], ['sportType', 'BIKE']])
			},
			fetch,
			cookies,
			locals: { isAuthenticated: true, isAthlete: true, isCoach: false }
		});

		assert.equal(result.status, 422);
		assert.equal(result.data.message, 'GPX not accepted.');
		assert.equal(fetch.mock.calls.length, 1);
		assert.match(String(fetch.mock.calls[0].arguments[0]), /\/api\/workout\/me\/gpx$/);
	});

	test('rejects wrong, oversized and broken GPX files before calling the backend', async () => {
		const fetch = mock.fn();
		const upload = (file) =>
			actions.uploadGpx({
				request: { formData: async () => new Map([['workoutId', 'workout-1'], ['file', file]]) },
				fetch,
				cookies,
				locals: { isAuthenticated: true }
			});

		const wrongType = await upload(new File(['hello'], 'photo.png', { type: 'image/png' }));
		assert.equal(wrongType.status, 400);
		assert.match(wrongType.data.message, /Falsche Datei/);

		const broken = await upload(new File(['<gpx><trk></gpx>'], 'broken.gpx', { type: 'application/gpx+xml' }));
		assert.equal(broken.status, 400);
		assert.match(broken.data.message, /fehlerhaftes XML/);

		const huge = new File(['<gpx/>'], 'huge.gpx', { type: 'application/gpx+xml' });
		Object.defineProperty(huge, 'size', { value: 16 * 1024 * 1024 });
		const tooLarge = await upload(huge);
		assert.equal(tooLarge.status, 413);
		assert.match(tooLarge.data.message, /zu gross/);

		assert.equal(fetch.mock.calls.length, 0);
	});

	test('maps a backend 413 or invalid GPX ProblemDetail to a readable upload error', async () => {
		const file = new File(['<gpx/>'], 'track.gpx', { type: 'application/gpx+xml' });
		const run = (response) =>
			actions.uploadGpx({
				request: { formData: async () => new Map([['workoutId', 'w'], ['file', file]]) },
				fetch: async () => response,
				cookies,
				locals: { isAuthenticated: true }
			});
		const tooLarge = await run(new Response('', { status: 413 }));
		assert.match(tooLarge.data.message, /zu gross/);
		const invalid = await run(new Response(JSON.stringify({ detail: 'Ungültige GPX-Datei.' }), { status: 400 }));
		assert.equal(invalid.data.message, 'Ungültige GPX-Datei.');
	});

	test('calculates the performance board from own workouts and completed data', async () => {
		const today = new Date().toISOString().slice(0, 10);
		const fetch = async (url) => {
			const target = String(url);
			if (target.includes('/api/workout?') && target.includes('pageSize=100')) {
				return Response.json({ content: [{ id: 'w1', scheduledDate: today, workoutState: 'COMPLETED' }] });
			}
			if (target.includes('/api/completedworkout')) {
				return Response.json({ content: [{ id: 'c1', workoutId: 'w1', actualDurationMinutes: 60, rpe: 7 }] });
			}
			return Response.json({ content: [] });
		};
		const result = await load({ url: new URL('http://localhost/workouts'), fetch, cookies, locals: { isCoach: false, isAthlete: true } });
		assert.equal(result.performance.available, true);
		assert.equal(result.performance.entryCount, 1);
		assert.equal(result.performance.series.length, 42);
		assert.ok(result.performance.current.ctl > 0);
		assert.ok(Math.abs(result.performance.current.tsb - (result.performance.current.ctl - result.performance.current.atl)) < 1e-9);
		assert.equal(result.performance.trend.hasHeartRate, false);
	});

	test('keeps the page usable when performance data cannot be loaded and parses planning drafts', async () => {
		const fetch = async (url) =>
			String(url).includes('pageSize=100') && String(url).includes('/api/workout?')
				? new Response(JSON.stringify({ detail: 'Datenbankzugriff fehlgeschlagen.' }), { status: 503 })
				: Response.json({ content: [] });
		const result = await load({
			url: new URL('http://localhost/workouts?draftTitle=Lauf&draftSport=BIKE&draftDuration=90'),
			fetch,
			cookies,
			locals: { isCoach: false, isAthlete: true }
		});
		assert.equal(result.performance.available, false);
		assert.equal(result.performance.error, 'Datenbankzugriff fehlgeschlagen.');
		assert.equal(result.draft.title, 'Lauf');
		assert.equal(result.draft.sportType, 'BIKE');
		assert.equal(result.draft.durationMinutes, 90);
	});

	test('deletes a completed workout through the backend and reports 404 and 409 details', async () => {
		const ok = await actions.deleteCompletedWorkout({
			request: { formData: async () => new Map([['completedId', 'c/1']]) },
			fetch: async (url, options) => {
				assert.match(url, /\/api\/completedworkout\/c%2F1$/);
				assert.equal(options.method, 'DELETE');
				return Response.json('DELETED');
			},
			cookies,
			locals: { isAuthenticated: true }
		});
		assert.equal(ok.success, true);

		for (const status of [404, 409]) {
			const failure = await actions.deleteCompletedWorkout({
				request: { formData: async () => new Map([['completedId', 'c1']]) },
				fetch: async () => new Response(JSON.stringify({ detail: `Fehler ${status}` }), { status }),
				cookies,
				locals: { isAuthenticated: true }
			});
			assert.equal(failure.status, status);
			assert.equal(failure.data.message, `Fehler ${status}`);
		}
	});});
