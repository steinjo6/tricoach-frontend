import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthGrid, classifyWorkout, getMonthRange } from './calendar.js';

const today = new Date('2026-06-17T10:00:00');

describe('month calendar', () => {
	test('derives a Monday-to-Sunday grid and neighbouring months', () => {
		const range = getMonthRange('2026-06', today);
		assert.equal(range.label, 'Juni 2026');
		assert.equal(range.from, '2026-06-01');
		assert.equal(range.to, '2026-07-05');
		assert.equal(range.prev, '2026-05');
		assert.equal(range.next, '2026-07');
		assert.equal(getMonthRange('2026-12', today).next, '2027-01');
		assert.equal(getMonthRange('2026-01', today).prev, '2025-12');
	});

	test('falls back to the current month for invalid parameters', () => {
		assert.equal(getMonthRange('garbage', today).month, '2026-06');
		assert.equal(getMonthRange('2026-13', today).month, '2026-06');
	});

	test('places planned, completed and race entries on their days', () => {
		const workouts = [
			{ id: 'w1', title: 'Lauf', sportType: 'RUN', scheduledDate: '2026-06-17', workoutState: 'ASSIGNED' },
			{ id: 'w2', title: 'Rad', sportType: 'BIKE', scheduledDate: '2026-06-18', workoutState: 'COMPLETED_WITH_GPX' },
			{ id: 'w3', title: 'Schwimmen', sportType: 'SWIM', scheduledDate: '2026-06-20', workoutState: 'ASSIGNED' }
		];
		const weeks = buildMonthGrid({
			month: '2026-06',
			workouts,
			completedByWorkoutId: { w3: { id: 'c3' } },
			races: [{ id: 'r1', name: 'Zürich Triathlon', raceDate: '2026-06-17' }],
			today
		});
		const days = weeks.flat();
		assert.equal(weeks.length, 5);
		assert.ok(weeks.every((week) => week.length === 7));

		const wednesday = days.find((day) => day.dateStr === '2026-06-17');
		assert.equal(wednesday.isToday, true);
		assert.equal(wednesday.isRaceDay, true);
		assert.deepEqual(wednesday.entries.map((entry) => entry.kind), ['race', 'planned']);
		assert.equal(days.find((day) => day.dateStr === '2026-06-18').entries[0].kind, 'completed');
		assert.equal(days.find((day) => day.dateStr === '2026-06-20').entries[0].kind, 'completed');
		assert.equal(days.find((day) => day.dateStr === '2026-07-02').inMonth, false);
	});

	test('treats a recorded completed workout as completed even without a final state', () => {
		assert.equal(classifyWorkout({ workoutState: 'ASSIGNED' }, { id: 'c' }), 'completed');
		assert.equal(classifyWorkout({ workoutState: 'PLANNED' }, null), 'planned');
	});
});
