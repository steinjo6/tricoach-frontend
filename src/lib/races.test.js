import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { sortRaces, tomorrowIso } from './races.js';
import { isDashboardEmpty } from './dashboard.js';

describe('race and dashboard helpers', () => {
	test('sorts races by date and ignores entries without id', () => {
		const sorted = sortRaces([{ id: 'b', raceDate: '2026-09-01' }, { id: 'a', raceDate: '2026-06-01' }, { raceDate: '2026-01-01' }, { id: 'c' }]);
		assert.deepEqual(sorted.map((race) => race.id), ['a', 'b', 'c']);
	});

	test('computes tomorrow in local time', () => {
		assert.equal(tomorrowIso(new Date(2026, 5, 30, 12)), '2026-07-01');
	});

	test('shows the quick start only for a completely empty dashboard', () => {
		assert.equal(isDashboardEmpty({ kpis: { totalWorkouts: 0 }, races: [], workouts: [] }), true);
		assert.equal(isDashboardEmpty({ kpis: { totalWorkouts: 2 }, races: [], workouts: [] }), false);
		assert.equal(isDashboardEmpty({ kpis: { totalWorkouts: 0 }, races: [{ id: 'r' }], workouts: [] }), false);
		assert.equal(isDashboardEmpty({ kpis: {}, races: [], workouts: [{ id: 'w' }] }), false);
		assert.equal(isDashboardEmpty(), true);
	});
});