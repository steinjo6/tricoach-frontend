import { fail, redirect } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl, readProblem } from '#lib/server/api.js';
import { loadCompletedByWorkoutId } from '#lib/server/workout-loaders.js';
import { buildRequestPayload, buildWeekSummary, failureHint, sanitizeInvite } from '#lib/coaching.js';
import { getWeekDateRange } from '#lib/ui-helpers.js';

const REQUEST_STATUSES = new Set(['ALL', 'PENDING', 'ACCEPTED', 'DECLINED']);

function getRequestList(payload) {
	if (Array.isArray(payload)) return payload;
	if (Array.isArray(payload?.content)) return payload.content;
	if (Array.isArray(payload?.requests)) return payload.requests;
	return [];
}

async function loadWeekSummary({ fetch, headers, baseUrl, locals }) {
	const range = getWeekDateRange();
	const scope = locals.isCoach ? 'ATHLETES' : 'OWN';
	try {
		const requests = [
			fetch(`${baseUrl}/api/workout?scope=${scope}&from=${range.from}&to=${range.to}&pageNumber=1&pageSize=100`, { headers }),
			loadCompletedByWorkoutId({ fetch, headers, baseUrl }),
			locals.isCoach ? fetch(`${baseUrl}/api/athlete?pageNumber=1&pageSize=100`, { headers }) : Promise.resolve(null)
		];
		const [workoutsRes, completedByWorkoutId, athletesRes] = await Promise.all(requests);
		if (!workoutsRes.ok) return { ...range, rows: [], unavailable: true };

		const workouts = (await workoutsRes.json())?.content ?? [];
		const athletes = athletesRes?.ok ? ((await athletesRes.json())?.content ?? []) : [];
		const names = new Map(athletes.map((athlete) => [athlete.id, athlete.name || 'Athlet']));
		const summary = buildWeekSummary({
			workouts: Array.isArray(workouts) ? workouts : [],
			completedByWorkoutId,
			labelFor: (id) => names.get(id) || (locals.isCoach ? 'Athlet' : 'Ich'),
			range
		});
		return { ...summary, unavailable: false };
	} catch (error) {
		console.warn('[COACHING] Week summary failed:', error?.message || 'Backend unavailable.');
		return { ...range, rows: [], unavailable: true };
	}
}

export async function load({ url, fetch, cookies, locals }) {
	if (!locals.isCoach && !locals.isAthlete) throw redirect(303, '/dashboard');

	const selectedStatus = url.searchParams.get('status')?.toUpperCase() || 'PENDING';
	const status = REQUEST_STATUSES.has(selectedStatus) ? selectedStatus : 'PENDING';
	// Alle Anfragen laden: Status-Filter und Richtung werden in der Ansicht angewendet, der Messenger braucht ACCEPTED-Verbindungen.
	const baseUrl = getApiBaseUrl();
	const headers = { Authorization: `Bearer ${cookies.get('jwt_token')}` };
	const base = {
		status,
		isCoach: Boolean(locals.isCoach),
		isAthlete: Boolean(locals.isAthlete),
		me: { email: locals.user?.email ?? '' },
		invite: sanitizeInvite(url.searchParams.get('invite')),
		threadId: url.searchParams.get('thread') || ''
	};

	let requests = [];
	let loadError = null;
	let loadStatus = null;
	try {
		const response = await fetch(`${baseUrl}/api/coaching/requests`, { headers });
		if (response.ok) {
			requests = getRequestList(await response.json());
		} else {
			loadStatus = response.status;
			loadError = await extractApiErrorMessage(response, 'Anfragen konnten nicht geladen werden');
		}
	} catch (error) {
		console.error('[COACHING] Request list failed:', error?.message || 'Backend unavailable.');
		loadStatus = 503;
		loadError = 'Backend nicht erreichbar. Bitte versuche es erneut.';
	}

	const summary = await loadWeekSummary({ fetch, headers, baseUrl, locals });
	return { ...base, requests, loadError, loadStatus, summary };
}

export const actions = {
	request: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated || (!locals.isCoach && !locals.isAthlete)) {
			return fail(403, {
				action: 'request',
				message: 'Nur Coaches und Athleten können Coaching-Anfragen senden.',
				hint: failureHint(403)
			});
		}

		const formData = await request.formData();
		const role = locals.isCoach ? 'COACH' : 'ATHLETE';
		const { body, error } = buildRequestPayload({
			role,
			target: formData.get('target'),
			message: formData.get('message')
		});
		if (error) return fail(400, { action: 'request', message: error });

		const target = String(body.athleteEmail ?? body.coachEmail ?? '');
		if (target && target === String(locals.user?.email ?? '').trim().toLowerCase()) {
			return fail(400, { action: 'request', message: 'Eine Coaching-Anfrage an dich selbst ist nicht möglich.' });
		}

		return submitRequest({
			action: 'request',
			fetch,
			cookies,
			method: 'POST',
			url: `${getApiBaseUrl()}/api/coaching/requests`,
			body,
			fallback: 'Verbindungsanfrage konnte nicht gesendet werden',
			successMessage: (status) =>
				status === 200
					? 'Es besteht bereits eine offene Anfrage an diese Person – es wurde keine zweite erstellt.'
					: 'Verbindungsanfrage wurde gesendet.'
		});
	},

	accept: async (event) => updateRequest(event, 'accept', 'Anfrage angenommen.'),
	decline: async (event) => updateRequest(event, 'decline', 'Anfrage abgelehnt.'),
	withdraw: async (event) => updateRequest(event, null, 'Anfrage zurückgezogen bzw. Verbindung beendet.')
};

async function updateRequest({ request, fetch, cookies, locals }, verb, successMessage) {
	const actionName = verb ?? 'withdraw';
	if (!locals.isAuthenticated || (!locals.isCoach && !locals.isAthlete)) {
		return fail(403, {
			action: actionName,
			message: 'Du bist nicht berechtigt, diese Anfrage zu ändern.',
			hint: failureHint(403)
		});
	}

	const formData = await request.formData();
	const requestId = formData.get('requestId')?.toString().trim() || '';
	if (!requestId) return fail(400, { action: actionName, message: 'Anfrage-ID fehlt.' });

	const endpoint = `${getApiBaseUrl()}/api/coaching/requests/${encodeURIComponent(requestId)}`;
	// Das Backend entscheidet, wer antworten darf (nur die angefragte Seite) und liefert 403/404/409 mit ProblemDetail.
	return submitRequest({
		action: actionName,
		requestId,
		fetch,
		cookies,
		method: verb ? 'PUT' : 'DELETE',
		url: verb ? `${endpoint}/${verb}` : endpoint,
		fallback: 'Anfrage konnte nicht aktualisiert werden',
		successMessage: () => successMessage
	});
}

async function submitRequest({ action, requestId, fetch, cookies, method, url, body, fallback, successMessage }) {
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
			const problem = await readProblem(response, fallback);
			return fail(response.status, {
				action,
				requestId,
				message: problem.message,
				hint: failureHint(response.status)
			});
		}
		return { action, requestId, success: true, message: successMessage(response.status) };
	} catch (error) {
		console.error('[COACHING] Request action failed:', error?.message || 'Backend unavailable.');
		return fail(503, {
			action,
			requestId,
			message: 'Backend nicht erreichbar. Bitte versuche es erneut.',
			hint: failureHint(503)
		});
	}
}
