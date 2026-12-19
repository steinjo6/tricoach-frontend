import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'session-token' };
const raceFields = new Map([
	['name', 'City Run'],
	['raceDate', '2026-09-01'],
	['distanceType', 'TEN_K'],
	['athleteId', 'athlete-1']
]);

describe('races page server risk checks', () => {
	test('limits athlete race queries to the signed-in user, not a supplied athleteId', async () => {
		let raceUrl = '';
		let athleteRequestCount = 0;
		const result = await load({
			url: new URL('http://localhost/races?athleteId=other-athlete'),
			fetch: async (url, options) => {
				assert.equal(options.headers.Authorization, 'Bearer session-token');
				if (String(url).includes('/api/race?')) {
					raceUrl = String(url);
					return Response.json({ content: [] });
				}
				athleteRequestCount += 1;
				return Response.json({ content: [] });
			},
			cookies,
			locals: { isCoach: false }
		});

		assert.doesNotMatch(raceUrl, /athleteId/);
		assert.equal(athleteRequestCount, 0);
		assert.equal(result.athleteFilter, '');
	});

	test('requires coach athlete assignment and forwards ownership errors from backend', async (t) => {
		const missingAssignment = await actions.createRace({
			request: { formData: async () => new Map([...raceFields].filter(([key]) => key !== 'athleteId')) },
			fetch: async () => assert.fail('must validate before calling backend'),
			cookies,
			locals: { isAuthenticated: true, isCoach: true }
		});
		assert.equal(missingAssignment.status, 400);

		await t.test('preserves ProblemDetail.detail for conflicts', async () => {
			const result = await actions.createRace({
				request: { formData: async () => raceFields },
				fetch: async (_url, options) => {
					assert.equal(options.headers.Authorization, 'Bearer session-token');
					assert.deepEqual(JSON.parse(options.body), {
						name: 'City Run',
						raceDate: '2026-09-01',
						distanceType: 'TEN_K',
						athleteId: 'athlete-1'
					});
					return new Response(JSON.stringify({ detail: 'Athlet gehört nicht zu diesem Coach.' }), { status: 409 });
				},
				cookies,
				locals: { isAuthenticated: true, isCoach: true }
			});

			assert.equal(result.status, 409);
			assert.equal(result.data.message, 'Athlet gehört nicht zu diesem Coach.');
		});
	});

	test('does not forward an athleteId supplied by an athlete', async () => {
		const result = await actions.createRace({
			request: { formData: async () => raceFields },
			fetch: async (_url, options) => {
				assert.equal(options.headers.Authorization, 'Bearer session-token');
				assert.deepEqual(JSON.parse(options.body), {
					name: 'City Run',
					raceDate: '2026-09-01',
					distanceType: 'TEN_K'
				});
				return Response.json({ id: 'race-1' }, { status: 201 });
			},
			cookies,
			locals: { isAuthenticated: true, isCoach: false, isAthlete: true }
		});

		assert.equal(result.success, true);
	});
});
