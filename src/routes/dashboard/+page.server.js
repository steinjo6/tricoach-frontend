import { getApiBaseUrl } from '#lib/server/api.js';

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

export async function load({ url, fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const onlyMine = url.searchParams.get('onlyMine') === 'true';

	const baseUrl = getApiBaseUrl();
	const kpisUrl = `${baseUrl}/api/workout/kpis?onlyMine=${onlyMine}`;
	const weeklyStatsUrl = `${baseUrl}/api/workout/stats/weekly?onlyMine=${onlyMine}`;
	const racesUrl = `${baseUrl}/api/race?pageNumber=1&pageSize=100`;
	const workoutsUrl = `${baseUrl}/api/workout?pageNumber=1&pageSize=100`;

	const headers = {};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	let kpis = EMPTY_KPIS;
	let weeklyStats = EMPTY_WEEKLY_STATS;
	let races = [];
	let workouts = [];
	let error = null;

	try {
		const [kpisRes, weeklyRes, racesRes, workoutsRes] = await Promise.allSettled([
			fetch(kpisUrl, { headers }),
			fetch(weeklyStatsUrl, { headers }),
			fetch(racesUrl, { headers }),
			fetch(workoutsUrl, { headers })
		]);

		if (kpisRes.status === 'fulfilled') {
			const response = kpisRes.value;
			if (response.status === 401) {
				error = 'Bitte melde dich an, um deine eigenen Trainings-KPIs anzuzeigen.';
			} else if (response.ok) {
				const text = await response.text();
				const data = text ? JSON.parse(text) : {};
				kpis = {
					...EMPTY_KPIS,
					...data,
					bySportType: Array.isArray(data?.bySportType) ? data.bySportType : []
				};
			} else {
				error = `KPIs konnten nicht geladen werden (${response.status}).`;
			}
		} else {
			console.error('[DEBUG] KPI Fetch-Fehler:', kpisRes.reason);
			error = 'Backend nicht erreichbar oder Antwort fehlerhaft.';
		}

		if (weeklyRes.status === 'fulfilled') {
			const response = weeklyRes.value;
			if (response.ok) {
				const text = await response.text();
				const data = text ? JSON.parse(text) : [];
				weeklyStats = Array.isArray(data) ? data : [];
			} else if (response.status === 401) {
				if (!error) {
					error = 'Bitte melde dich an, um deine eigenen Trainings-KPIs anzuzeigen.';
				}
			} else {
				console.warn('[DEBUG] Weekly Stats Fetch-Status:', response.status);
			}
		} else {
			console.error('[DEBUG] Weekly Stats Fetch-Fehler:', weeklyRes.reason);
		}

		if (racesRes.status === 'fulfilled') {
			const response = racesRes.value;
			if (response.ok) {
				const text = await response.text();
				const data = text ? JSON.parse(text) : {};
				races = Array.isArray(data?.content) ? data.content : [];
			}
		}

		if (workoutsRes.status === 'fulfilled') {
			const response = workoutsRes.value;
			if (response.ok) {
				const text = await response.text();
				const data = text ? JSON.parse(text) : {};
				workouts = Array.isArray(data?.content) ? data.content : [];
			}
		}

		return {
			kpis,
			weeklyStats,
			races,
			workouts,
			onlyMine,
			error
		};
	} catch (err) {
		console.error('[DEBUG] Dashboard Load-Fehler:', err);
		return {
			kpis: EMPTY_KPIS,
			weeklyStats: EMPTY_WEEKLY_STATS,
			races: [],
			workouts: [],
			onlyMine,
			error: 'Backend nicht erreichbar oder Antwort fehlerhaft.'
		};
	}
}