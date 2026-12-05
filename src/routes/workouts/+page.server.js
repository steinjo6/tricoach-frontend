import { env } from '$env/dynamic/public';
import { fail } from '@sveltejs/kit';

const DEFAULT_API_BASE_URL =
	'https://tricoach-backend-steinjo6-e4gad5b5b9e4cfdd.belgiumcentral-01.azurewebsites.net';

export async function load({ url, fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const currentPage = parseInt(url.searchParams.get('pageNumber') || '1');
	const pageSize = parseInt(url.searchParams.get('pageSize') || '4');

	const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
	const targetUrl = `${baseUrl}/api/workout?pageSize=${pageSize}&pageNumber=${currentPage}`;

	try {
		const response = await fetch(targetUrl, {
			headers: {
				Authorization: `Bearer ${token}`
			}
		});

		if (response.ok) {
			const data = await response.json();
			return {
				workouts: data.content || [],
				nrOfPages: data.totalPages || 0,
				currentPage: currentPage
			};
		}
	} catch (error) {
		console.error('[DEBUG] Fetch-Fehler:', error);
	}

	return {
		workouts: [],
		nrOfPages: 0,
		currentPage: 1
	};
}

export const actions = {
	createWorkout: async ({ request, fetch, cookies }) => {
		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const athleteId = formData.get('athleteId')?.toString().trim();
		const sportType = formData.get('sportType')?.toString();
		const distanceKm = parseFloat(formData.get('distanceKm')?.toString() || '0');

		const workoutPayload = {
			athleteId,
			sportType,
			distanceKm,
			title: `${sportType} Training`,
			description: 'Erfasst via TriCoach Frontend',
			durationMinutes: 45
		};

		const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

		try {
			const response = await fetch(`${baseUrl}/api/workout`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(workoutPayload)
			});

			if (response.ok) {
				return { success: true };
			}
			return fail(response.status, {
				success: false,
				message: `Fehler beim Erstellen (${response.status})`
			});
		} catch (error) {
			return fail(500, { success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	createMyWorkout: async ({ request, fetch, cookies }) => {
		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const title = formData.get('title')?.toString().trim();
		const description = formData.get('description')?.toString().trim() || '';
		const sportType = formData.get('sportType')?.toString();
		const durationMinutes = parseFloat(formData.get('durationMinutes')?.toString() || '');
		const distanceKm = parseFloat(formData.get('distanceKm')?.toString() || '');

		if (!title || !sportType || Number.isNaN(durationMinutes) || durationMinutes <= 0) {
			return fail(400, {
				success: false,
				message: 'Bitte Titel, Sportart und eine gültige Dauer (> 0 Minuten) angeben.'
			});
		}

		const workoutPayload = {
			title,
			description,
			sportType,
			durationMinutes,
			distanceKm: Number.isNaN(distanceKm) ? 0 : distanceKm
		};

		const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

		try {
			const response = await fetch(`${baseUrl}/api/workout/me`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(workoutPayload)
			});

			if (response.ok) {
				return { success: true };
			}
			return fail(response.status, {
				success: false,
				message: `Eigenes Workout konnte nicht erstellt werden (${response.status})`
			});
		} catch (error) {
			return fail(500, { success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	assignToMe: async ({ request, fetch, cookies }) => {
		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const workoutId = formData.get('workoutId')?.toString();
		const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

		try {
			const response = await fetch(`${baseUrl}/api/service/me/assignworkout`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({ workoutId })
			});

			if (!response.ok) {
				return fail(response.status, {
					success: false,
					message: `Zuweisung fehlgeschlagen (${response.status})`
				});
			}
			return { success: true };
		} catch (error) {
			return fail(500, { success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	completeMyWorkout: async ({ request, fetch, cookies }) => {
		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const workoutId = formData.get('workoutId')?.toString();
		const rpe = Number(formData.get('rpe'));
		const painLevel = Number(formData.get('painLevel'));
		const feedbackComment = formData.get('feedbackComment')?.toString().trim() || null;

		if (!workoutId || !Number.isInteger(rpe) || rpe < 1 || rpe > 10) {
			return fail(400, {
				success: false,
				message: 'RPE ist ein Pflichtfeld und muss zwischen 1 und 10 liegen.'
			});
		}

		if (!Number.isInteger(painLevel) || painLevel < 0 || painLevel > 10) {
			return fail(400, {
				success: false,
				message: 'Pain Level ist ein Pflichtfeld und muss zwischen 0 und 10 liegen.'
			});
		}

		const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

		try {
			const response = await fetch(`${baseUrl}/api/service/me/completeworkout`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({
					workoutId,
					rpe,
					painLevel,
					feedbackComment
				})
			});

			if (!response.ok) {
				return fail(response.status, {
					success: false,
					message: `Abschliessen fehlgeschlagen (${response.status})`
				});
			}
			return { success: true };
		} catch (error) {
			return fail(500, { success: false, message: 'Backend nicht erreichbar.' });
		}
	}
};