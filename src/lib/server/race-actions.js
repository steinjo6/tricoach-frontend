import { fail } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';

/** Wettkampf-Mutationen; werden vom Dashboard-Modal per Form-Action (?/createRace usw.) aufgerufen. */
export const actions = {
	createRace: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'createRace',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const name = formData.get('name')?.toString().trim() || '';
		const raceDate = formData.get('raceDate')?.toString().trim() || '';
		const distanceType = formData.get('distanceType')?.toString().trim() || '';
		const athleteId = formData.get('athleteId')?.toString().trim() || '';

		if (!name || !raceDate || !distanceType) {
			return fail(400, {
				action: 'createRace',
				success: false,
				message: 'Bitte Name, Wettkampfdatum und Distanztyp angeben.'
			});
		}

		if (locals.isCoach && !athleteId) {
			return fail(400, {
				action: 'createRace',
				success: false,
				message: 'Bitte wähle als Coach einen verbundenen Athleten aus.'
			});
		}

		const payload = {
			name,
			raceDate,
			distanceType,
			...(locals.isCoach && athleteId ? { athleteId } : {})
		};

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/race`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(payload)
			});

			if (response.ok) {
				return {
					action: 'createRace',
					success: true,
					message: 'Zielwettkampf erfolgreich erstellt.'
				};
			}

			return fail(response.status, {
				action: 'createRace',
				success: false,
				message: await extractApiErrorMessage(response, 'Zielwettkampf konnte nicht erstellt werden')
			});
		} catch (error) {
			console.error('[DEBUG] createRace error:', error);
			return fail(500, {
				action: 'createRace',
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	},

	updateRace: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'updateRace',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const raceId = formData.get('raceId')?.toString().trim() || '';
		const name = formData.get('name')?.toString().trim() || '';
		const raceDate = formData.get('raceDate')?.toString().trim() || '';
		const distanceType = formData.get('distanceType')?.toString().trim() || '';
		const athleteId = formData.get('athleteId')?.toString().trim() || '';

		if (!raceId || !name || !raceDate || !distanceType) {
			return fail(400, {
				action: 'updateRace',
				raceId,
				success: false,
				message: 'Bitte alle Pflichtfelder (Name, Datum, Distanztyp) ausfüllen.'
			});
		}

		const payload = {
			name,
			raceDate,
			distanceType,
			...(locals.isCoach && athleteId ? { athleteId } : {})
		};

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/race/${encodeURIComponent(raceId)}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(payload)
			});

			if (response.ok) {
				return {
					action: 'updateRace',
					raceId,
					success: true,
					message: 'Zielwettkampf erfolgreich aktualisiert.'
				};
			}

			return fail(response.status, {
				action: 'updateRace',
				raceId,
				success: false,
				message: await extractApiErrorMessage(response, 'Zielwettkampf konnte nicht aktualisiert werden')
			});
		} catch (error) {
			console.error('[DEBUG] updateRace error:', error);
			return fail(500, {
				action: 'updateRace',
				raceId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	},

	deleteRace: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'deleteRace',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const raceId = formData.get('raceId')?.toString().trim() || '';

		if (!raceId) {
			return fail(400, {
				action: 'deleteRace',
				success: false,
				message: 'Race-ID fehlt.'
			});
		}

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/race/${encodeURIComponent(raceId)}`, {
				method: 'DELETE',
				headers: { Authorization: `Bearer ${token}` }
			});

			if (response.ok) {
				return {
					action: 'deleteRace',
					raceId,
					success: true,
					message: 'Zielwettkampf gelöscht.'
				};
			}

			return fail(response.status, {
				action: 'deleteRace',
				raceId,
				success: false,
				message: await extractApiErrorMessage(response, 'Zielwettkampf konnte nicht gelöscht werden')
			});
		} catch (error) {
			console.error('[DEBUG] deleteRace error:', error);
			return fail(500, {
				action: 'deleteRace',
				raceId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	}
};
