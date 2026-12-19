import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { actions, load } from './+page.server.js';

const cookies = { get: () => 'test-token' };
const form = (entries) => ({ formData: async () => new Map(entries) });

describe('proposals route', () => {
	test('loads the filtered list and an unfiltered deep-linked proposal', async () => {
		const fetch = async (url) => {
			if (String(url).endsWith('/api/proposal?state=PROPOSED')) return Response.json([{ id: 'p1', state: 'PROPOSED' }]);
			if (String(url).endsWith('/api/proposal/p9')) return Response.json({ id: 'p9', state: 'APPLIED' });
			return new Response('', { status: 404 });
		};
		const result = await load({ url: new URL('http://localhost/proposals?state=PROPOSED&id=p9'), fetch, cookies, locals: { isCoach: true } });
		assert.deepEqual(result.proposals.map((item) => item.id), ['p9', 'p1']);
		assert.equal(result.selectedId, 'p9');
		assert.equal(result.state, 'PROPOSED');
	});

	test('reports a missing deep-linked proposal with the backend reason', async () => {
		const fetch = async (url) =>
			String(url).endsWith('/api/proposal/gone')
				? new Response(JSON.stringify({ detail: 'Vorschlag nicht gefunden.' }), { status: 404 })
				: Response.json([]);
		const result = await load({ url: new URL('http://localhost/proposals?id=gone'), fetch, cookies, locals: {} });
		assert.equal(result.selectedError, 'Vorschlag nicht gefunden.');
		assert.deepEqual(result.proposals, []);
	});

	test('restricts review actions to coaches and forwards backend conflicts', async () => {
		const fetch = mock.fn(async () => new Response(JSON.stringify({ detail: 'Bereits entschieden.' }), { status: 409 }));
		const athlete = await actions.approve({ request: form([['proposalId', 'p1']]), fetch, cookies, locals: { isAuthenticated: true, isCoach: false } });
		assert.equal(athlete.status, 403);
		assert.equal(fetch.mock.calls.length, 0);

		const conflict = await actions.reject({ request: form([['proposalId', 'p1']]), fetch, cookies, locals: { isAuthenticated: true, isCoach: true } });
		assert.equal(conflict.status, 409);
		assert.equal(conflict.data.message, 'Bereits entschieden.');
		assert.match(fetch.mock.calls[0].arguments[0], /\/api\/proposal\/p1\/reject$/);
	});

	test('approves a proposal with POST', async () => {
		const result = await actions.approve({
			request: form([['proposalId', 'p1']]),
			fetch: async (url, options) => {
				assert.equal(options.method, 'POST');
				return Response.json({ id: 'p1', state: 'APPLIED' });
			},
			cookies,
			locals: { isAuthenticated: true, isCoach: true }
		});
		assert.equal(result.success, true);
	});
});
