import { fail } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';

export async function load({ fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const baseUrl = getApiBaseUrl();

	let proposals = [];
	let loadError = null;

	try {
		const response = await fetch(`${baseUrl}/api/proposal`, {
			headers: {
				Authorization: `Bearer ${token}`
			}
		});

		if (response.ok) {
			const data = await response.json();
			if (Array.isArray(data)) {
				proposals = data;
			} else if (Array.isArray(data?.content)) {
				proposals = data.content;
			} else {
				proposals = [];
			}
		} else {
			loadError = await extractApiErrorMessage(
				response,
				'Anpassungsvorschläge konnten nicht geladen werden'
			);
		}
	} catch (error) {
		console.error('[DEBUG] Fetch-Fehler Proposals:', error);
		loadError = 'Backend nicht erreichbar oder Anfrage fehlgeschlagen.';
	}

	return {
		proposals,
		loadError
	};
}

export const actions = {
	approve: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'approve',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'approve',
				success: false,
				message: 'Nur Coaches dürfen Anpassungsvorschläge freigeben (403).'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const proposalId = formData.get('proposalId')?.toString().trim();

		if (!proposalId) {
			return fail(400, {
				action: 'approve',
				success: false,
				message: 'Keine Vorschlags-ID angegeben.'
			});
		}

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/proposal/${encodeURIComponent(proposalId)}/approve`,
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${token}`
					}
				}
			);

			if (response.ok) {
				return {
					action: 'approve',
					proposalId,
					success: true,
					message: 'Vorschlag erfolgreich freigegeben!'
				};
			}

			return fail(response.status, {
				action: 'approve',
				proposalId,
				success: false,
				message: await extractApiErrorMessage(response, 'Freigabe fehlgeschlagen')
			});
		} catch (error) {
			console.error('[DEBUG] Approve-Fehler:', error);
			return fail(500, {
				action: 'approve',
				proposalId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	},

	reject: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'reject',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'reject',
				success: false,
				message: 'Nur Coaches dürfen Anpassungsvorschläge ablehnen (403).'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const proposalId = formData.get('proposalId')?.toString().trim();

		if (!proposalId) {
			return fail(400, {
				action: 'reject',
				success: false,
				message: 'Keine Vorschlags-ID angegeben.'
			});
		}

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/proposal/${encodeURIComponent(proposalId)}/reject`,
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${token}`
					}
				}
			);

			if (response.ok) {
				return {
					action: 'reject',
					proposalId,
					success: true,
					message: 'Vorschlag erfolgreich abgelehnt.'
				};
			}

			return fail(response.status, {
				action: 'reject',
				proposalId,
				success: false,
				message: await extractApiErrorMessage(response, 'Ablehnen fehlgeschlagen')
			});
		} catch (error) {
			console.error('[DEBUG] Reject-Fehler:', error);
			return fail(500, {
				action: 'reject',
				proposalId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	}
};
