import { fail, redirect } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';

const REQUEST_STATUSES = new Set(['ALL', 'PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN']);

function getRequestList(payload) {
	if (Array.isArray(payload)) return payload;
	if (Array.isArray(payload?.content)) return payload.content;
	if (Array.isArray(payload?.requests)) return payload.requests;
	return [];
}

export async function load({ url, fetch, cookies, locals }) {
	if (!locals.isCoach && !locals.isAthlete) throw redirect(303, '/dashboard');

	const selectedStatus = url.searchParams.get('status')?.toUpperCase() || 'PENDING';
	const status = REQUEST_STATUSES.has(selectedStatus) ? selectedStatus : 'PENDING';
	const params = new URLSearchParams();
	if (status !== 'ALL') params.set('status', status);

	try {
		const response = await fetch(`${getApiBaseUrl()}/api/coaching/requests?${params}`, {
			headers: { Authorization: `Bearer ${cookies.get('jwt_token')}` }
		});
		if (!response.ok) {
			return {
				requests: [],
				status,
				isCoach: locals.isCoach,
				isAthlete: locals.isAthlete,
				loadError: await extractApiErrorMessage(response, 'Anfragen konnten nicht geladen werden')
			};
		}

		return {
			requests: getRequestList(await response.json()),
			status,
			isCoach: locals.isCoach,
			isAthlete: locals.isAthlete,
			loadError: null
		};
	} catch (error) {
		console.error('[COACHING] Request list failed:', error?.message || 'Backend unavailable.');
		return {
			requests: [],
			status,
			isCoach: locals.isCoach,
			isAthlete: locals.isAthlete,
			loadError: 'Backend nicht erreichbar. Bitte versuche es erneut.'
		};
	}
}

export const actions = {
	request: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated || !locals.isAthlete) {
			return fail(403, { message: 'Nur angemeldete Athleten können eine Verbindung anfragen.' });
		}

		const formData = await request.formData();
		const coachId = formData.get('coachId')?.toString().trim() || '';
		if (!coachId) return fail(400, { message: 'Bitte gib die Coach-ID an.' });

		return submitRequest({
			fetch,
			cookies,
			method: 'POST',
			url: `${getApiBaseUrl()}/api/coaching/requests`,
			body: { coachId },
			fallback: 'Verbindungsanfrage konnte nicht gesendet werden.',
			successMessage: 'Verbindungsanfrage wurde gesendet.'
		});
	},

	accept: async (event) => updateRequest(event, 'accept', 'Anfrage angenommen.'),
	decline: async (event) => updateRequest(event, 'decline', 'Anfrage abgelehnt.'),
	withdraw: async (event) => updateRequest(event, null, 'Anfrage oder Verbindung entfernt.')
};

async function updateRequest({ request, fetch, cookies, locals }, action, successMessage) {
	if (!locals.isAuthenticated || (action && !locals.isCoach) || (!action && !locals.isCoach && !locals.isAthlete)) {
		return fail(403, { message: 'Du bist nicht berechtigt, diese Anfrage zu ändern.' });
	}

	const formData = await request.formData();
	const requestId = formData.get('requestId')?.toString().trim() || '';
	if (!requestId) return fail(400, { message: 'Anfrage-ID fehlt.' });

	const endpoint = `${getApiBaseUrl()}/api/coaching/requests/${encodeURIComponent(requestId)}`;
	return submitRequest({
		fetch,
		cookies,
		method: action ? 'POST' : 'DELETE',
		url: action ? `${endpoint}/${action}` : endpoint,
		fallback: 'Anfrage konnte nicht aktualisiert werden.',
		successMessage
	});
}

async function submitRequest({ fetch, cookies, method, url, body, fallback, successMessage }) {
	try {
		const response = await fetch(url, {
			method,
			headers: {
				Authorization: `Bearer ${cookies.get('jwt_token')}`,
				...(body ? { 'Content-Type': 'application/json' } : {})
			},
			...(body ? { body: JSON.stringify(body) } : {})
		});
		if (!response.ok) {
			return fail(response.status, { message: await extractApiErrorMessage(response, fallback) });
		}
		return { success: true, message: successMessage };
	} catch (error) {
		console.error('[COACHING] Request action failed:', error?.message || 'Backend unavailable.');
		return fail(503, { message: 'Backend nicht erreichbar. Bitte versuche es erneut.' });
	}
}
