import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';

/** Durchgeführte Einheiten der Nutzerin bzw. des Nutzers, nach Workout-ID indiziert. */
export async function loadCompletedByWorkoutId({ fetch, headers, baseUrl = getApiBaseUrl() }) {
	try {
		const response = await fetch(`${baseUrl}/api/completedworkout?pageNumber=1&pageSize=100`, { headers });
		if (!response.ok) return {};
		const data = await response.json();
		const list = Array.isArray(data?.content) ? data.content : [];
		return Object.fromEntries(list.filter((item) => item?.workoutId).map((item) => [item.workoutId, item]));
	} catch (error) {
		console.warn('[WORKOUTS] Completed workouts request failed:', error?.message || 'Backend unavailable.');
		return {};
	}
}

/** Vergleiche geplant/absolviert für alle Einheiten mit ausgewertetem GPX; Fehler werden pro Einheit gemeldet. */
export async function loadComparisons({ fetch, headers, workouts, baseUrl = getApiBaseUrl() }) {
	const comparisonByWorkoutId = {};
	const comparisonErrorsByWorkoutId = {};
	const results = await Promise.all(
		workouts
			.filter((workout) => workout?.workoutState === 'COMPLETED_WITH_GPX')
			.map(async (workout) => {
				try {
					const response = await fetch(`${baseUrl}/api/workout/${encodeURIComponent(workout.id)}/comparison`, { headers });
					if (response.ok) return [workout.id, await response.json(), null];
					return [workout.id, null, await extractApiErrorMessage(response, 'Vergleich geplant/absolviert konnte nicht geladen werden')];
				} catch (error) {
					console.warn('[WORKOUTS] Comparison request failed:', error?.message || 'Backend unavailable.');
					return [workout.id, null, 'Vergleich aktuell nicht verfügbar. Bitte erneut laden.'];
				}
			})
	);
	for (const [id, comparison, problem] of results) {
		if (comparison) comparisonByWorkoutId[id] = comparison;
		if (problem) comparisonErrorsByWorkoutId[id] = problem;
	}
	return { comparisonByWorkoutId, comparisonErrorsByWorkoutId };
}
