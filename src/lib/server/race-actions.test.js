import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { actions } from './race-actions.js';

const cookies = { get: () => 'session-token' };
const raceFields = new Map([
	['name', 'City Run'],
	['raceDate', '2026-09-01'],
	['distanceType', 'TEN_K'],
	['athleteId', 'athlete-1']
]);

describe('race actions risk checks', () => {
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
