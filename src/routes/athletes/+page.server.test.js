import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'athlete-token' };

describe('athletes page server risk checks', () => {
	test('sends the session token and exposes backend ProblemDetail on load failure', async () => {
		const result = await load({
			url: new URL('http://localhost/athletes'),
			fetch: async (_url, options) => {
				assert.equal(options.headers.Authorization, 'Bearer athlete-token');
				return new Response(JSON.stringify({ detail: 'Coach-Zugriff erforderlich.' }), { status: 403 });
			},
			cookies,
			locals: { isCoach: true }
		});

		assert.equal(result.loadError, 'Coach-Zugriff erforderlich.');
		assert.deepEqual(result.athletes, []);
	});

	test('prevents athletes from updating or deleting connected athletes', async (t) => {
		for (const action of ['updateAthlete', 'deleteAthlete']) {
			await t.test(action, async () => {
				let called = false;
				const result = await actions[action]({
					request: { formData: async () => new Map([['athleteId', 'other-athlete'], ['email', 'x@example.test']]) },
					fetch: async () => { called = true; },
					cookies,
					locals: { isAuthenticated: true, isCoach: false }
				});

				assert.equal(result.status, 403);
				assert.equal(called, false);
			});
		}
	});

	test('forwards the token and backend ownership error for coach updates', async () => {
		const result = await actions.updateAthlete({
			request: { formData: async () => new Map([['athleteId', 'athlete-2'], ['email', 'athlete@example.test']]) },
			fetch: async (url, options) => {
				assert.match(String(url), /\/api\/athlete\/athlete-2$/);
				assert.equal(options.headers.Authorization, 'Bearer athlete-token');
				return new Response(JSON.stringify({ detail: 'Athlet gehört nicht zu diesem Coach.' }), { status: 403 });
			},
			cookies,
			locals: { isAuthenticated: true, isCoach: true }
		});

		assert.equal(result.status, 403);
		assert.equal(result.data.message, 'Athlet gehört nicht zu diesem Coach.');
	});
});
