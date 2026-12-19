import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	escapeHtml,
	renderMarkdown,
	calculateRaceCountdown,
	getNextUpcomingRace,
	getWeekDateRange,
	getWorkoutsForWeek
} from './ui-helpers.js';

describe('ui-helpers test suite', () => {
	describe('escapeHtml', () => {
		test('escapes special characters', () => {
			assert.equal(escapeHtml('<b>"hello" & \'world\'</b>'), '&lt;b&gt;&quot;hello&quot; &amp; &#039;world&#039;&lt;/b&gt;');
		});

		test('handles null and undefined', () => {
			assert.equal(escapeHtml(null), '');
			assert.equal(escapeHtml(undefined), '');
		});
	});

	describe('renderMarkdown', () => {
		test('renders bold and italic', () => {
			const md = 'Das ist **fett** und das ist *kursiv*.';
			const html = renderMarkdown(md);
			assert.ok(html.includes('<strong>fett</strong>'));
			assert.ok(html.includes('<em>kursiv</em>'));
		});

		test('renders inline code', () => {
			const md = 'Führe `npm run test` aus.';
			const html = renderMarkdown(md);
			assert.ok(html.includes('<code class="px-1 py-0 bg-light text-dark rounded border">npm run test</code>'));
		});

		test('renders headings', () => {
			const md = '# Titel 1\n## Titel 2\n### Titel 3';
			const html = renderMarkdown(md);
			assert.ok(html.includes('<h3 class="mt-2 mb-1 fw-bold">Titel 1</h3>'));
			assert.ok(html.includes('<h4 class="mt-2 mb-1 fw-bold">Titel 2</h4>'));
			assert.ok(html.includes('<h5 class="mt-2 mb-1 fw-bold">Titel 3</h5>'));
		});

		test('renders code blocks safely', () => {
			const md = '```javascript\nconsole.log("<test>");\n```';
			const html = renderMarkdown(md);
			assert.ok(html.includes('<pre'));
			assert.ok(html.includes('&lt;test&gt;'));
		});

		test('renders unordered lists', () => {
			const md = '- Punkt 1\n- Punkt 2\n- Punkt 3';
			const html = renderMarkdown(md);
			assert.ok(html.includes('<ul>') || html.includes('<ul class="mb-2 ps-3">'));
			assert.ok(html.includes('<li>Punkt 1</li>'));
			assert.ok(html.includes('<li>Punkt 2</li>'));
		});
	});

	describe('calculateRaceCountdown', () => {
		const refDate = new Date('2026-06-15T12:00:00Z');

		test('calculates countdown for future race (> 1 day)', () => {
			const result = calculateRaceCountdown('2026-06-25', refDate);
			assert.equal(result.days, 10);
			assert.equal(result.text, 'noch 10 Tage');
			assert.equal(result.badgeClass, 'bg-primary');
		});

		test('calculates countdown for tomorrow', () => {
			const result = calculateRaceCountdown('2026-06-16', refDate);
			assert.equal(result.days, 1);
			assert.equal(result.text, 'Morgen (1 Tag)');
			assert.equal(result.badgeClass, 'bg-warning text-dark');
		});

		test('calculates countdown for today', () => {
			const result = calculateRaceCountdown('2026-06-15', refDate);
			assert.equal(result.days, 0);
			assert.equal(result.text, 'Heute!');
			assert.equal(result.badgeClass, 'bg-success');
		});

		test('calculates countdown for past race', () => {
			const result = calculateRaceCountdown('2026-06-10', refDate);
			assert.equal(result.days, -5);
			assert.equal(result.text, 'vor 5 Tag(en)');
			assert.equal(result.badgeClass, 'bg-secondary');
		});

		test('handles empty or invalid date', () => {
			const result = calculateRaceCountdown('', refDate);
			assert.equal(result.days, null);
			assert.equal(result.text, 'Kein Datum');
		});
	});

	describe('getNextUpcomingRace', () => {
		const refDate = new Date('2026-06-15T12:00:00Z');

		test('returns closest future race', () => {
			const races = [
				{ id: '1', name: 'Past Race', raceDate: '2026-05-01' },
				{ id: '2', name: 'Next Race', raceDate: '2026-07-01' },
				{ id: '3', name: 'Far Race', raceDate: '2026-09-01' }
			];
			const next = getNextUpcomingRace(races, refDate);
			assert.equal(next?.id, '2');
			assert.equal(next?.name, 'Next Race');
		});

		test('falls back to latest past race if all in past', () => {
			const races = [
				{ id: '1', name: 'Old Race', raceDate: '2026-01-01' },
				{ id: '2', name: 'Recent Past Race', raceDate: '2026-05-01' }
			];
			const next = getNextUpcomingRace(races, refDate);
			assert.equal(next?.id, '2');
		});

		test('handles empty array or null', () => {
			assert.equal(getNextUpcomingRace([], refDate), null);
			assert.equal(getNextUpcomingRace(null, refDate), null);
		});
	});

	describe('getWorkoutsForWeek', () => {
		const refDate = new Date('2026-06-17T12:00:00Z'); // Wednesday

		test('creates 7 days Monday to Sunday', () => {
			const days = getWorkoutsForWeek([], refDate);
			assert.equal(days.length, 7);
			assert.equal(days[0].dayName, 'Mo');
			assert.equal(days[0].dateStr, '2026-06-15');
			assert.equal(days[2].dayName, 'Mi');
			assert.equal(days[2].dateStr, '2026-06-17');
			assert.equal(days[2].isToday, true);
			assert.equal(days[6].dayName, 'So');
			assert.equal(days[6].dateStr, '2026-06-21');
		});

		test('places workouts on their scheduled dates', () => {
			const workouts = [
				{ id: 'w1', title: 'Montagslauf', scheduledDate: '2026-06-15', sportType: 'RUN' },
				{ id: 'w2', title: 'Mittwochsrad', scheduledDate: '2026-06-17', sportType: 'BIKE' },
				{ id: 'w3', title: 'Anderes Datum', scheduledDate: '2026-07-01', sportType: 'SWIM' }
			];
			const days = getWorkoutsForWeek(workouts, refDate);
			assert.equal(days[0].workouts.length, 1);
			assert.equal(days[0].workouts[0].title, 'Montagslauf');
			assert.equal(days[2].workouts.length, 1);
			assert.equal(days[2].workouts[0].title, 'Mittwochsrad');
			assert.equal(days[1].workouts.length, 0); // Tuesday
		});

		describe('getWeekDateRange', () => {
			test('returns the selected Monday-to-Sunday range across year boundaries', () => {
				assert.deepEqual(getWeekDateRange(new Date(2026, 11, 31, 10), 1), {
					from: '2027-01-04',
					to: '2027-01-10'
				});
			});

			test('supports the previous week from a Sunday reference', () => {
				assert.deepEqual(getWeekDateRange(new Date(2026, 5, 21, 10), -1), {
					from: '2026-06-08',
					to: '2026-06-14'
				});
			});
		});
	});
});
