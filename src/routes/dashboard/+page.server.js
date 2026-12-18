import { env } from '$env/dynamic/public';

const DEFAULT_API_BASE_URL =
	'https://tricoach-backend-steinjo6-e4gad5b5b9e4cfdd.belgiumcentral-01.azurewebsites.net';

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

	const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
	const kpisUrl = `${baseUrl}/api/workout/kpis?onlyMine=${onlyMine}`;
	const weeklyStatsUrl = `${baseUrl}/api/workout/stats/weekly?onlyMine=${onlyMine}`;

	const headers = {};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	let kpis = EMPTY_KPIS;
	let weeklyStats = EMPTY_WEEKLY_STATS;
	let error = null;

	try {
		const [kpisRes, weeklyRes] = await Promise.allSettled([
			fetch(kpisUrl, { headers }),
			fetch(weeklyStatsUrl, { headers })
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

		return {
			kpis,
			weeklyStats,
			onlyMine,
			error
		};
	} catch (err) {
		console.error('[DEBUG] Dashboard Load-Fehler:', err);
		return {
			kpis: EMPTY_KPIS,
			weeklyStats: EMPTY_WEEKLY_STATS,
			onlyMine,
			error: 'Backend nicht erreichbar oder Antwort fehlerhaft.'
		};
	}
}