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
});
