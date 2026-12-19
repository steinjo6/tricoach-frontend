import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildDraftQuery,
	comparisonMetric,
	completedStatusLabel,
	formatDuration,
	formatPace,
	parseWorkoutDraft,
	planVsActual,
	sportMeta,
	workoutCaps,
	workoutStateLabel
} from './workout-view.js';

describe('workout view helpers', () => {
	test('never exposes raw status enums in labels', () => {
		for (const state of ['GPX_REQUIRED', 'COMPLETED_WITH_GPX', 'COMPLETED', 'ASSIGNED', 'PLANNED', 'SOMETHING_NEW']) {
			assert.doesNotMatch(workoutStateLabel(state), /[A-Z]{3,}_[A-Z]+/);
		}
		assert.equal(workoutStateLabel('GPX_REQUIRED'), 'GPX ausstehend');
		assert.equal(completedStatusLabel('FEEDBACK_GIVEN'), 'Feedback erhalten');
	});

	test('formats pace and duration for display', () => {
		assert.equal(formatPace(5.5), '5:30 min/km');
		assert.equal(formatPace(4.999), '5:00 min/km');
		assert.equal(formatPace(null), '-');
		assert.equal(formatDuration(63), '1 h 03 min');
		assert.equal(formatDuration(45), '45 min');
	});

	test('keeps the backend plan-versus-actual format with delta', () => {
		const text = comparisonMetric(
			{ planned: { distanceKm: 10 }, actual: { distanceKm: 10.4 }, deltas: { distanceKm: 0.4 } },
			'distanceKm',
			1,
			'km'
		);
		assert.equal(text, 'Soll 10.0 / Ist 10.4 km · Δ +0.4 km');
		assert.equal(comparisonMetric({}, 'distanceKm', 1, 'km'), null);
		assert.deepEqual(planVsActual(10, 9.5), { planned: 10, actual: 9.5, delta: -0.5 });
		assert.equal(planVsActual(10, null).delta, null);
	});

	test('maps sports to colours and falls back for unknown types', () => {
		assert.equal(sportMeta('swim').short, 'Swim');
		assert.equal(sportMeta('RUN').label, 'Laufen');
		assert.equal(sportMeta('YOGA').label, 'Training');
	});

	test('round-trips and sanitises workout drafts from query parameters', () => {
		const query = buildDraftQuery(
			{ title: 'Grundlage', sportType: 'BIKE', scheduledDate: '2026-06-20', durationMinutes: 90, distanceKm: 40 },
			{ scope: 'OWN' }
		);
		const draft = parseWorkoutDraft(new URLSearchParams(query));
		assert.equal(draft.title, 'Grundlage');
		assert.equal(draft.sportType, 'BIKE');
		assert.equal(draft.durationMinutes, 90);
		assert.equal(parseWorkoutDraft(new URLSearchParams('draftSport=BIKE')), null);

		const hostile = parseWorkoutDraft(new URLSearchParams('draftTitle=x&draftSport=EVIL&draftDate=nope&draftDuration=-5&draftDistance=abc'));
		assert.equal(hostile.sportType, 'RUN');
		assert.equal(hostile.scheduledDate, '');
		assert.equal(hostile.durationMinutes, '');
		assert.equal(hostile.distanceKm, '');
	});

	test('derives UI capabilities per role and scope', () => {
		const planned = { id: 'w', workoutState: 'PLANNED', assignedTo: null, createdByAthlete: false };
		const athleteCaps = workoutCaps({ workout: planned, email: 'a@b.ch', isAthlete: true });
		assert.equal(athleteCaps.canAssign, true);
		assert.equal(athleteCaps.canEdit, false);
		assert.equal(athleteCaps.canDelete, false);
		assert.equal(athleteCaps.canUploadGpx, true);

		const assigned = { id: 'w', workoutState: 'ASSIGNED', assignedTo: 'a@b.ch' };
		assert.equal(workoutCaps({ workout: assigned, email: 'a@b.ch', isAthlete: true }).canComplete, true);
		assert.equal(workoutCaps({ workout: assigned, email: 'other@b.ch', isAthlete: true }).canComplete, false);

		const coachCaps = workoutCaps({ workout: planned, isCoach: true, scope: 'ATHLETES' });
		assert.equal(coachCaps.canEdit, true);
		assert.equal(coachCaps.canDelete, true);
		assert.equal(coachCaps.canUploadGpx, false);
		assert.equal(coachCaps.canAssign, false);

		const done = { id: 'w', workoutState: 'COMPLETED_WITH_GPX', createdByAthlete: true };
		assert.equal(workoutCaps({ workout: done, completed: { id: 'c' }, isAthlete: true }).canUploadGpx, false);
		assert.equal(workoutCaps({ workout: done, completed: { id: 'c' }, isAthlete: true }).canDeleteCompleted, true);
	});});
