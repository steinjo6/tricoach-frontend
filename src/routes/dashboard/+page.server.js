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
	bySportType: []
};

export async function load({ url, fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const onlyMine = url.searchParams.get('onlyMine') === 'true';

	const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
	const targetUrl = `${baseUrl}/api/workout/kpis?onlyMine=${onlyMine}`;

	try {
		const headers = {};
		if (token) {
			headers.Authorization = `Bearer ${token}`;
		}

		const response = await fetch(targetUrl, { headers });

		if (response.status === 401) {
			return {
				kpis: EMPTY_KPIS,
				onlyMine,
				error: 'Bitte melde dich an, um deine eigenen Trainings-KPIs anzuzeigen.'
			};
		}

		if (response.ok) {
			const text = await response.text();
			const data = text ? JSON.parse(text) : {};
			return {
				kpis: {
					...EMPTY_KPIS,
					...data,
					bySportType: Array.isArray(data?.bySportType) ? data.bySportType : []
				},
				onlyMine,
				error: null
			};
		}

		return {
			kpis: EMPTY_KPIS,
			onlyMine,
			error: `KPIs konnten nicht geladen werden (${response.status}).`
		};
	} catch (error) {
		console.error('[DEBUG] KPI Fetch-Fehler:', error);
		return {
			kpis: EMPTY_KPIS,
			onlyMine,
			error: 'Backend nicht erreichbar oder Antwort fehlerhaft.'
		};
	}
}