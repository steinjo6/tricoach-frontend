import { fail } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';

export async function load({ url, fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const currentPage = Math.max(1, parseInt(url.searchParams.get('pageNumber') || '1', 10) || 1);
	const pageSize = Math.max(1, parseInt(url.searchParams.get('pageSize') || '4', 10) || 4);

	const baseUrl = getApiBaseUrl();
	const targetUrl = `${baseUrl}/api/athlete?pageSize=${pageSize}&pageNumber=${currentPage}`;

	let athletes = [];
	let nrOfPages = 0;
	let loadError = null;

	try {
		const response = await fetch(targetUrl, {
			headers: {
				Authorization: `Bearer ${token}`
			}
		});

		if (response.ok) {
			const data = await response.json();
			athletes = data.content || [];
			nrOfPages = data.totalPages || 0;
		} else {
			loadError = await extractApiErrorMessage(response, 'Athletes konnten nicht geladen werden');
		}
	} catch (error) {
		console.error('[DEBUG] Fetch-Fehler Athletes:', error);
		loadError = 'Backend nicht erreichbar.';
	}

	return {
		athletes,
		nrOfPages,
		currentPage,
		loadError
	};
}

export const actions = {
	createAthlete: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'createAthlete', success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'createAthlete',
				success: false,
				message: 'Nur Coaches oder Admins dürfen Athletes anlegen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const name = formData.get('name')?.toString().trim() || '';
		const email = formData.get('email')?.toString().trim() || '';

		if (!name || !email) {
			return fail(400, {
				action: 'createAthlete',
				success: false,
				message: 'Bitte Name und E-Mail angeben.'
			});
		}

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/athlete`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({ name, email })
			});

			if (response.ok) {
				return {
					action: 'createAthlete',
					success: true,
					message: 'Athlete erfolgreich erfasst!'
				};
			}
			return fail(response.status, {
				action: 'createAthlete',
				success: false,
				message: await extractApiErrorMessage(response, 'Fehler beim Erstellen')
			});
		} catch (error) {
			return fail(500, { action: 'createAthlete', success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	updateAthlete: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'updateAthlete', success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'updateAthlete',
				success: false,
				message: 'Nur Coaches oder Admins dürfen Athletes bearbeiten.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const athleteId = formData.get('athleteId')?.toString().trim() || '';
		const name = formData.get('name')?.toString().trim() || '';
		const email = formData.get('email')?.toString().trim() || '';

		if (!athleteId || !email) {
			return fail(400, {
				action: 'updateAthlete',
				athleteId,
				success: false,
				message: 'Bitte ID und eine gültige E-Mail-Adresse angeben.'
			});
		}

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/athlete/${encodeURIComponent(athleteId)}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({ name, email })
			});

			if (response.ok) {
				return {
					action: 'updateAthlete',
					athleteId,
					success: true,
					message: 'Athlete erfolgreich aktualisiert!'
				};
			}
			return fail(response.status, {
				action: 'updateAthlete',
				athleteId,
				success: false,
				message: await extractApiErrorMessage(response, 'Athlete konnte nicht aktualisiert werden')
			});
		} catch (error) {
			return fail(500, { action: 'updateAthlete', athleteId, success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	deleteAthlete: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'deleteAthlete', success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'deleteAthlete',
				success: false,
				message: 'Nur Coaches oder Admins dürfen Athletes löschen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const athleteId = formData.get('athleteId')?.toString().trim() || '';

		if (!athleteId) {
			return fail(400, {
				action: 'deleteAthlete',
				success: false,
				message: 'Athlete-ID fehlt.'
			});
		}

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/athlete/${encodeURIComponent(athleteId)}`, {
				method: 'DELETE',
				headers: {
					Authorization: `Bearer ${token}`
				}
			});

			if (response.ok) {
				return {
					action: 'deleteAthlete',
					athleteId,
					success: true,
					message: 'Athlete gelöscht.'
				};
			}
			return fail(response.status, {
				action: 'deleteAthlete',
				athleteId,
				success: false,
				message: await extractApiErrorMessage(response, 'Athlete konnte nicht gelöscht werden')
			});
		} catch (error) {
			return fail(500, { action: 'deleteAthlete', athleteId, success: false, message: 'Backend nicht erreichbar.' });
		}
	}
};