import { fail } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl, readProblem } from '#lib/server/api.js';

const STATES = new Set(['PROPOSED', 'APPROVED', 'REJECTED', 'APPLIED']);

export async function load({ url, fetch, cookies, locals }) {
	const state = url.searchParams.get('state')?.toUpperCase();
	const selectedId = url.searchParams.get('id')?.trim() || '';
	const headers = { Authorization: `Bearer ${cookies.get('jwt_token')}` };
	const baseUrl = getApiBaseUrl();
	const params = new URLSearchParams();
	if (STATES.has(state)) params.set('state', state);
	const query = params.toString();

	let proposals = [];
	let loadError = null;
	let loadStatus = null;
	let selectedError = null;

	try {
		const response = await fetch(`${baseUrl}/api/proposal${query ? `?${query}` : ''}`, { headers });
		if (response.ok) {
			const data = await response.json();
			proposals = Array.isArray(data) ? data : [];
		} else {
			loadStatus = response.status;
			loadError = await extractApiErrorMessage(response, 'Vorschläge konnten nicht geladen werden');
		}

		// Deep-Link aus dem KI-Chat: Vorschlag auch dann anzeigen, wenn er nicht in der gefilterten Liste steht
		if (selectedId && !proposals.some((item) => item.id === selectedId)) {
			const single = await fetch(`${baseUrl}/api/proposal/${encodeURIComponent(selectedId)}`, { headers });
			if (single.ok) proposals = [await single.json(), ...proposals];
			else selectedError = (await readProblem(single, 'Vorschlag konnte nicht geladen werden')).message;
		}
	} catch (error) {
		console.error('[PROPOSALS] Load failed:', error?.message || 'Backend unavailable.');
		loadStatus = 503;
		loadError = 'Backend nicht erreichbar. Bitte versuche es erneut.';
	}

	return {
		proposals,
		state: STATES.has(state) ? state : 'ALL',
		selectedId,
		selectedError,
		loadError,
		loadStatus,
		isCoach: Boolean(locals.isCoach)
	};
}

export const actions = {
	approve: async (event) => review(event, 'approve', 'Vorschlag freigegeben.'),
	reject: async (event) => review(event, 'reject', 'Vorschlag abgelehnt.')
};

async function review({ request, fetch, cookies, locals }, verb, successMessage) {
	if (!locals.isAuthenticated) {
		return fail(401, { action: verb, success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
	}
	if (!locals.isCoach) {
		return fail(403, { action: verb, success: false, message: 'Nur Coaches mit angenommener Coaching-Anfrage dürfen Vorschläge prüfen.' });
	}

	const proposalId = (await request.formData()).get('proposalId')?.toString().trim() || '';
	if (!proposalId) return fail(400, { action: verb, success: false, message: 'Vorschlags-ID fehlt.' });

	try {
		const response = await fetch(`${getApiBaseUrl()}/api/proposal/${encodeURIComponent(proposalId)}/${verb}`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${cookies.get('jwt_token')}` }
		});
		if (!response.ok) {
			return fail(response.status, {
				action: verb,
				proposalId,
				success: false,
				message: await extractApiErrorMessage(response, 'Vorschlag konnte nicht aktualisiert werden')
			});
		}
		return { action: verb, proposalId, success: true, message: successMessage };
	} catch (error) {
		console.error('[PROPOSALS] Review failed:', error?.message || 'Backend unavailable.');
		return fail(503, { action: verb, proposalId, success: false, message: 'Backend nicht erreichbar. Bitte versuche es erneut.' });
	}
}
