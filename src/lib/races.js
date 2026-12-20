export const NEW_RACE_ID = '__new';

export const DISTANCE_LABELS = {
	SPRINT: 'Sprint',
	OLYMPIC: 'Olympic',
	HALF: 'Half (70.3)',
	FULL: 'Full (Ironman)'
};

/** Wettkämpfe aufsteigend nach Datum (ohne Datum zuletzt). */
export function sortRaces(races) {
	return [...(races ?? [])]
		.filter((race) => race?.id)
		.sort((a, b) => String(a.raceDate || '9999-12-31').localeCompare(String(b.raceDate || '9999-12-31')));
}

export function tomorrowIso(now = new Date()) {
	const date = new Date(now);
	date.setDate(date.getDate() + 1);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
