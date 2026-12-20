import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';
import { loadCompletedByWorkoutId, loadComparisons } from '#lib/server/workout-loaders.js';
import { getMonthRange } from '#lib/calendar.js';
import { getWeekDateRange } from '#lib/ui-helpers.js';
import { actions as workoutActions } from '../workouts/+page.server.js';
import { actions as raceActions } from '#lib/server/race-actions.js';

const EMPTY_KPIS = {
	totalWorkouts: 0,
	completedWorkouts: 0,
	totalPlannedDistanceKm: 0,
	totalActualDistanceKm: 0,
	totalPlannedDurationMinutes: 0,
	totalActualDurationMinutes: 0,
	totalElevationGainMeters: 0,
	averageRpe: null,
	averagePainLevel: null,
	averageMentalScore: null,
	bySportType: []
};

const EMPTY_WEEKLY_STATS = [];

// Kalender- und Wettkampf-Modal: dieselben Mutationen wie unter /workouts bzw. für Wettkämpfe (inkl. Rollen- und Scope-Prüfung dort)
export const actions = { ...workoutActions, ...raceActions };

export async function load({ url, fetch, cookies, locals }) {
	const view = url.searchParams.get('view') === 'month' ? 'month' : 'week';
	const parsedOffset = Number.parseInt(url.searchParams.get('weekOffset') || '0', 10);
	const weekOffset = Number.isFinite(parsedOffset) ? Math.min(52, Math.max(-52, parsedOffset)) : 0;
	const monthRange = getMonthRange(url.searchParams.get('month'));
	const { from, to } = view === 'month' ? { from: monthRange.from, to: monthRange.to } : getWeekDateRange(new Date(), weekOffset);
	const scope = locals.isCoach ? 'ATHLETES' : 'OWN';
	const baseUrl = getApiBaseUrl();
	const headers = { Authorization: `Bearer ${cookies.get('jwt_token')}` };
	const kpisUrl = `${baseUrl}/api/workout/kpis?onlyMine=true`;
	const weeklyStatsUrl = `${baseUrl}/api/workout/stats/weekly?onlyMine=true`;
	const racesUrl = `${baseUrl}/api/race?pageNumber=1&pageSize=100`;
	const workoutsUrl = `${baseUrl}/api/workout?scope=${scope}&from=${from}&to=${to}&pageNumber=1&pageSize=100`;
	const athletesUrl = `${baseUrl}/api/athlete?pageNumber=1&pageSize=100`;

	let kpis = EMPTY_KPIS;
	let weeklyStats = EMPTY_WEEKLY_STATS;
	let races = [];
	let workouts = [];
	let athletes = [];
	let completedByWorkoutId = {};
	let comparisonByWorkoutId = {};
	let comparisonErrorsByWorkoutId = {};
	let error = null;

	try {
		const [kpisRes, weeklyRes, racesRes, workoutsRes, athletesRes, completed] = await Promise.allSettled([
			fetch(kpisUrl, { headers }),
			fetch(weeklyStatsUrl, { headers }),
			fetch(racesUrl, { headers }),
			fetch(workoutsUrl, { headers }),
			locals.isCoach ? fetch(athletesUrl, { headers }) : Promise.resolve(null),
			loadCompletedByWorkoutId({ fetch, headers, baseUrl })
		]);

		if (completed.status === 'fulfilled') completedByWorkoutId = completed.value;

		if (kpisRes.status === 'fulfilled') {
			const response = kpisRes.value;
			if (response.ok) {
				const data = await response.json();
				kpis = {
					...EMPTY_KPIS,
					...data,
					bySportType: Array.isArray(data?.bySportType) ? data.bySportType : []
				};
			} else {
				error = await extractApiErrorMessage(response, 'Trainings-KPIs konnten nicht geladen werden');
			}
		} else {
			console.error('[DASHBOARD] KPI request failed:', kpisRes.reason?.message || 'Backend unavailable.');
			error = 'Backend nicht erreichbar. Bitte versuche es erneut.';
		}

		if (weeklyRes.status === 'fulfilled' && weeklyRes.value.ok) {
			const data = await weeklyRes.value.json();
			weeklyStats = Array.isArray(data) ? data : [];
		} else if (weeklyRes.status === 'rejected') {
			console.warn('[DASHBOARD] Weekly stats request failed:', weeklyRes.reason?.message || 'Backend unavailable.');
		}

		if (racesRes.status === 'fulfilled' && racesRes.value.ok) {
			const data = await racesRes.value.json();
			races = Array.isArray(data?.content) ? data.content : [];
		}

		if (workoutsRes.status === 'fulfilled') {
			if (workoutsRes.value.ok) {
				const data = await workoutsRes.value.json();
				workouts = Array.isArray(data?.content) ? data.content : [];
			} else if (!error) {
				error = await extractApiErrorMessage(workoutsRes.value, 'Einheiten konnten nicht geladen werden');
			}
		} else {
			console.error('[DASHBOARD] Workout request failed:', workoutsRes.reason?.message || 'Backend unavailable.');
			error = error || 'Einheiten konnten nicht geladen werden. Bitte versuche es erneut.';
		}

		if (locals.isCoach && athletesRes.status === 'fulfilled' && athletesRes.value?.ok) {
			const data = await athletesRes.value.json();
			athletes = Array.isArray(data?.content) ? data.content : [];
		}

		({ comparisonByWorkoutId, comparisonErrorsByWorkoutId } = await loadComparisons({ fetch, headers, workouts, baseUrl }));
	} catch (err) {
		console.error('[DASHBOARD] Load failed:', err?.message || 'Invalid backend response.');
		error = 'Backend nicht erreichbar oder Antwort fehlerhaft.';
	}

	return {
		view,
		kpis,
		weeklyStats,
		races,
		workouts,
		athletes,
		completedByWorkoutId,
		comparisonByWorkoutId,
		comparisonErrorsByWorkoutId,
		weekOffset,
		monthRange,
		from,
		to,
		isCoach: Boolean(locals.isCoach),
		isAthlete: Boolean(locals.isAthlete),
		error
	};
}
