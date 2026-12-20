import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildIntensityTrend,
	buildLoadEntries,
	calculateLoadSeries,
	describeForm,
	describeTrendStatus,
	estimateLoad,
	toPolyline
} from './performance.js';

describe('performance board maths', () => {
	test('prefers GPX heart rate and falls back to RPE', () => {
		const withHr = estimateLoad({ actualDurationMinutes: 60, averageHeartRate: 152, rpe: 3 }, 190);
		const withRpe = estimateLoad({ actualDurationMinutes: 60, rpe: 6 });
		assert.equal(withHr.source, 'HEART_RATE');
		assert.ok(Math.abs(withHr.load - (152 / 190) ** 2 * 100) < 1e-9);
		assert.equal(withRpe.source, 'RPE');
		assert.ok(Math.abs(withRpe.load - 36) < 1e-9);
		assert.equal(estimateLoad({ actualDurationMinutes: 0, rpe: 5 }), null);
		assert.equal(estimateLoad({ actualDurationMinutes: 40 }), null);
	});

	test('computes CTL, ATL and TSB = CTL - ATL', () => {
		const series = calculateLoadSeries([{ date: '2026-06-10', load: 100 }], {
			endDate: new Date('2026-06-12T08:00:00'),
			days: 3,
			warmupDays: 2
		});
		assert.deepEqual(series.map((point) => point.date), ['2026-06-10', '2026-06-11', '2026-06-12']);
		const [first, second] = series;
		assert.ok(Math.abs(first.ctl - 100 / 42) < 1e-9);
		assert.ok(Math.abs(first.atl - 100 / 7) < 1e-9);
		assert.ok(Math.abs(first.tsb - (first.ctl - first.atl)) < 1e-9);
		assert.ok(first.tsb < 0);
		assert.ok(second.atl < first.atl);
	});

	test('joins loads with the planned date and reports missing heart rate honestly', () => {
		const workouts = [
			{ id: 'a', scheduledDate: '2026-06-01' },
			{ id: 'b', scheduledDate: '2026-06-02' },
			{ id: 'c', scheduledDate: '2026-06-03' }
		];
		const entries = buildLoadEntries(workouts, {
			a: { actualDurationMinutes: 60, rpe: 5 },
			b: { actualDurationMinutes: 45, rpe: 7 }
		});
		assert.equal(entries.length, 2);
		const trend = buildIntensityTrend(entries);
		assert.equal(trend.hasHeartRate, false);
		assert.equal(trend.points.length, 2);

		const withHr = buildIntensityTrend(
			buildLoadEntries([workouts[0]], { a: { actualDurationMinutes: 60, averageHeartRate: 150, maxHeartRate: 185 } })
		);
		assert.equal(withHr.hasHeartRate, true);
	});

	test('builds polylines and form descriptions', () => {
		assert.equal(toPolyline([0, 10], { width: 106, height: 56, min: 0, max: 10 }), '6.0,50.0 100.0,6.0');
		assert.equal(toPolyline([], { width: 10, height: 10, min: 0, max: 1 }), '');
		assert.equal(describeForm(null), 'Keine Daten');
		assert.match(describeForm(-30), /Erholung/);
		assert.equal(describeForm(0), 'Ausgewogen');
	});

	test('explains an empty or too short pulse trend instead of showing an empty chart', () => {
		const none = describeTrendStatus(buildIntensityTrend([]));
		assert.equal(none.state, 'insufficient');
		assert.match(none.message, /Noch zu wenig Einheiten mit Pulsdaten/);
		assert.match(none.message, /mindestens 2 GPX-Dateien/);

		const one = describeTrendStatus(buildIntensityTrend([{ date: '2026-06-01', load: 50, source: 'HEART_RATE', averageHeartRate: 150 }]));
		assert.equal(one.state, 'insufficient');
		assert.equal(one.pulseCount, 1);
		assert.match(one.message, /mindestens 2 GPX-Dateien/);

		const rpeOnly = describeTrendStatus(
			buildIntensityTrend([
				{ date: '2026-06-01', load: 50, source: 'RPE', averageHeartRate: null },
				{ date: '2026-06-02', load: 60, source: 'RPE', averageHeartRate: null }
			])
		);
		assert.equal(rpeOnly.state, 'insufficient');
	});

	test('shows the pulse trend as soon as two units have pulse data', () => {
		const trend = buildIntensityTrend([
			{ date: '2026-06-01', load: 50, source: 'HEART_RATE', averageHeartRate: 150 },
			{ date: '2026-06-03', load: 60, source: 'HEART_RATE', averageHeartRate: 155 }
		]);
		assert.deepEqual(describeTrendStatus(trend), { state: 'ok', pulseCount: 2, message: '' });
	});
});
