const MONTH_NAMES = [
	'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
	'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];
export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function toIsoDate(date) {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function monthKey(date) {
	return toIsoDate(date).slice(0, 7);
}

function shiftMonth(year, monthIndex, offset) {
	return monthKey(new Date(year, monthIndex + offset, 1, 12));
}

/**
 * Ermittelt Monat und das sichtbare Raster (Montag bis Sonntag, 5–6 Wochen).
 * Ungültige `month`-Parameter fallen auf den Monat von `referenceDate` zurück.
 * @param {string | null | undefined} monthParam `YYYY-MM`
 */
export function getMonthRange(monthParam, referenceDate = new Date()) {
	const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthParam || '');
	const year = match ? Number(match[1]) : referenceDate.getFullYear();
	const monthIndex = match ? Number(match[2]) - 1 : referenceDate.getMonth();

	const first = new Date(year, monthIndex, 1, 12);
	const last = new Date(year, monthIndex + 1, 0, 12);
	const gridStart = new Date(first);
	gridStart.setDate(first.getDate() - ((first.getDay() + 6) % 7));
	const gridEnd = new Date(last);
	gridEnd.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)));

	return {
		month: monthKey(first),
		label: `${MONTH_NAMES[monthIndex]} ${year}`,
		from: toIsoDate(gridStart),
		to: toIsoDate(gridEnd),
		prev: shiftMonth(year, monthIndex, -1),
		next: shiftMonth(year, monthIndex, 1),
		current: monthKey(referenceDate)
	};
}

/**
 * Einheit wird als abgeschlossen behandelt, sobald eine durchgeführte Einheit existiert
 * oder der Workout-Status dies anzeigt.
 */
export function classifyWorkout(workout, completed) {
	const state = workout?.workoutState;
	return completed || state === 'COMPLETED' || state === 'COMPLETED_WITH_GPX' ? 'completed' : 'planned';
}

/**
 * Baut das Monatsraster. Jede Zelle enthält Einheiten (`planned`/`completed`) und Wettkämpfe (`race`).
 * @returns {Array<Array<object>>} Wochen mit je 7 Tageszellen.
 */
export function buildMonthGrid({ month, workouts = [], completedByWorkoutId = {}, races = [], today = new Date() }) {
	const range = getMonthRange(month, today);
	const todayStr = toIsoDate(today);
	const byDate = new Map();
	const push = (date, entry) => {
		if (!byDate.has(date)) byDate.set(date, []);
		byDate.get(date).push(entry);
	};

	for (const workout of workouts) {
		if (!workout?.scheduledDate) continue;
		const completed = completedByWorkoutId?.[workout.id] ?? null;
		push(workout.scheduledDate, {
			kind: classifyWorkout(workout, completed),
			id: workout.id,
			sportType: workout.sportType,
			title: workout.title || workout.sportType || 'Einheit',
			workout,
			completed
		});
	}
	for (const race of races) {
		if (!race?.raceDate) continue;
		push(race.raceDate, { kind: 'race', id: race.id, title: race.name || 'Wettkampf', race });
	}

	const weeks = [];
	const cursor = new Date(`${range.from}T12:00:00`);
	while (toIsoDate(cursor) <= range.to) {
		const week = [];
		for (let i = 0; i < 7; i++) {
			const dateStr = toIsoDate(cursor);
			const entries = (byDate.get(dateStr) ?? []).sort((a, b) => (a.kind === 'race' ? -1 : b.kind === 'race' ? 1 : 0));
			week.push({
				dateStr,
				day: cursor.getDate(),
				inMonth: dateStr.slice(0, 7) === range.month,
				isToday: dateStr === todayStr,
				isRaceDay: entries.some((entry) => entry.kind === 'race'),
				entries
			});
			cursor.setDate(cursor.getDate() + 1);
		}
		weeks.push(week);
	}
	return weeks;
}
