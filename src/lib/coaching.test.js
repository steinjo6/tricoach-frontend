import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	ATHLETE_TO_COACH,
	COACH_TO_ATHLETE,
	buildInviteLink,
	buildRequestPayload,
	buildWeekSummary,
	failureHint,
	normalizeRequest,
	splitRequests,
	summaryToText
} from './coaching.js';

const coach = { email: 'coach@tricoach.ch', isCoach: true, isAthlete: false };
const athlete = { email: 'jamie@tricoach.ch', isCoach: false, isAthlete: true };

describe('coaching request directions', () => {
	test('coach-initiated requests are incoming for the athlete and sent for the coach', () => {
		const raw = { id: 'r1', status: 'PENDING', coachEmail: 'coach@tricoach.ch', athleteEmail: 'jamie@tricoach.ch' };
		const asCoach = normalizeRequest(raw, coach);
		const asAthlete = normalizeRequest(raw, athlete);
		assert.equal(asCoach.direction, COACH_TO_ATHLETE);
		assert.equal(asCoach.canWithdraw, true);
		assert.equal(asCoach.canAccept, false);
		assert.equal(asAthlete.canAccept, true);
		assert.equal(asAthlete.canDecline, true);
		assert.equal(asAthlete.canWithdraw, false);
		assert.equal(asAthlete.partnerEmail, 'coach@tricoach.ch');
	});

	test('athlete-initiated requests flip the actions', () => {
		const raw = { id: 'r2', status: 'PENDING', initiatedBy: 'ATHLETE', coachEmail: 'coach@tricoach.ch', athleteEmail: 'jamie@tricoach.ch', athleteName: 'Jamie' };
		const asCoach = normalizeRequest(raw, coach);
		assert.equal(asCoach.direction, ATHLETE_TO_COACH);
		assert.equal(asCoach.canAccept, true);
		assert.equal(asCoach.partnerName, 'Jamie');
		assert.equal(normalizeRequest(raw, athlete).canWithdraw, true);
	});

	test('accepted connections can be ended by both sides and never offer accept/decline', () => {
		const raw = { id: 'r3', status: 'accepted', coachEmail: 'coach@tricoach.ch', athleteEmail: 'jamie@tricoach.ch' };
		for (const me of [coach, athlete]) {
			const item = normalizeRequest(raw, me);
			assert.equal(item.status, 'ACCEPTED');
			assert.equal(item.canEnd, true);
			assert.equal(item.canAccept, false);
		}
	});

	test('falls back to the role when e-mails do not identify the party', () => {
		const raw = { id: 'r4', status: 'PENDING', initiatedBy: 'ATHLETE', athleteEmail: 'x@y.ch' };
		const { incoming, sent } = splitRequests([raw], { email: 'someone@else.ch', isCoach: true });
		assert.equal(incoming.length, 1);
		assert.equal(sent.length, 0);
	});
});

describe('coaching request payloads and hints', () => {
	test('coach targets athlete by id or e-mail, athlete targets coach by e-mail', () => {
		assert.deepEqual(buildRequestPayload({ role: 'COACH', target: ' Jamie@Tricoach.ch ' }).body, { athleteEmail: 'jamie@tricoach.ch' });
		assert.deepEqual(buildRequestPayload({ role: 'COACH', target: 'abc123', message: 'Hallo' }).body, { athleteId: 'abc123', message: 'Hallo' });
		assert.deepEqual(buildRequestPayload({ role: 'ATHLETE', target: 'coach@tricoach.ch' }).body, {
			coachEmail: 'coach@tricoach.ch',
			direction: ATHLETE_TO_COACH
		});
	});

	test('rejects empty targets, non-email coach targets and overlong messages', () => {
		assert.match(buildRequestPayload({ role: 'COACH', target: '  ' }).error, /Athleten/);
		assert.match(buildRequestPayload({ role: 'ATHLETE', target: 'coach-id' }).error, /E-Mail/);
		assert.match(buildRequestPayload({ role: 'COACH', target: 'a@b.ch', message: 'x'.repeat(501) }).error, /500/);
	});

	test('maps conflict statuses to clear German hints', () => {
		assert.match(failureHint(409), /bereits verknüpft/);
		assert.match(failureHint(404), /ungültige ID/);
		assert.match(failureHint(403), /Keine Berechtigung/);
		assert.equal(failureHint(418), null);
	});

	test('builds an invite link with an encoded code', () => {
		assert.equal(buildInviteLink('https://app.example/', 'coach+1@tricoach.ch'), 'https://app.example/coaching?invite=coach%2B1%40tricoach.ch');
	});
});

describe('weekly summary export', () => {
	test('aggregates planned and completed work per athlete', () => {
		const summary = buildWeekSummary({
			workouts: [
				{ id: 'w1', athleteId: 'a1', distanceKm: 10 },
				{ id: 'w2', athleteId: 'a1', distanceKm: 20 },
				{ id: 'w3', athleteId: 'a2', distanceKm: 5 }
			],
			completedByWorkoutId: { w1: { actualDistanceKm: 10.5, actualDurationMinutes: 55, rpe: 6 } },
			labelFor: (id) => ({ a1: 'Jamie', a2: 'Robin' })[id],
			range: { from: '2026-06-15', to: '2026-06-21' }
		});
		assert.equal(summary.rows[0].athlete, 'Jamie');
		assert.equal(summary.rows[0].completed, 1);
		assert.equal(summary.rows[0].planned, 2);
		assert.equal(summary.rows[1].averageRpe, null);
		const text = summaryToText(summary);
		assert.match(text, /2026-06-15 bis 2026-06-21/);
		assert.match(text, /Jamie: 1\/2 Einheiten, 10\.5 von 30\.0 km, 55 min, Ø RPE 6\.0/);
		assert.match(summaryToText({ ...summary, rows: [] }), /Keine Einheiten/);
	});
});
