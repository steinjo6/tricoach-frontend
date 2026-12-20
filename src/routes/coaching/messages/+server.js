import { json } from '@sveltejs/kit';
import { getApiBaseUrl, readProblem } from '#lib/server/api.js';
import { MESSAGE_MAX_LENGTH } from '#lib/messenger.js';

function problem(status, message) {
	return json({ message, status }, { status });
}

function messagesEndpoint(requestId) {
	return `${getApiBaseUrl()}/api/coaching/requests/${encodeURIComponent(requestId)}/messages`;
}

async function forward(url, init, fallback) {
	try {
		const response = await init.fetch(url, init.options);
		if (!response.ok) {
			const failure = await readProblem(response, fallback);
			return problem(response.status, failure.message);
		}
		return json(await response.json(), { status: response.status });
	} catch (error) {
		console.warn('[MESSENGER] Backend request failed:', error?.message || 'Backend unavailable.');
		return problem(503, 'Der Messenger ist momentan nicht erreichbar.');
	}
}

/**
 * Nachrichten einer Coaching-Beziehung (neueste zuerst, Cursor-Paginierung) vom Backend-Endpunkt
 * `GET /api/coaching/requests/{id}/messages`.
 * @type {import('./$types').RequestHandler}
 */
export async function GET({ url, fetch, cookies, locals }) {
	if (!locals.isAuthenticated) return problem(401, 'Nicht angemeldet. Bitte erneut einloggen.');
	const requestId = url.searchParams.get('requestId')?.trim();
	if (!requestId) return problem(400, 'Anfrage-ID fehlt.');

	const params = new URLSearchParams();
	const limit = Number(url.searchParams.get('limit'));
	if (Number.isInteger(limit) && limit >= 1 && limit <= 100) params.set('limit', String(limit));
	const cursor = url.searchParams.get('cursor')?.trim();
	if (cursor) params.set('cursor', cursor);

	const query = params.toString();
	return forward(
		`${messagesEndpoint(requestId)}${query ? `?${query}` : ''}`,
		{ fetch, options: { headers: { Authorization: `Bearer ${cookies.get('jwt_token')}` } } },
		'Nachrichten konnten nicht geladen werden'
	);
}

/** Sendet eine Nachricht über `POST /api/coaching/requests/{id}/messages`. */
export async function POST({ request, fetch, cookies, locals }) {
	if (!locals.isAuthenticated) return problem(401, 'Nicht angemeldet. Bitte erneut einloggen.');

	let input;
	try {
		input = await request.json();
	} catch {
		return problem(400, 'Ungültige Anfrage.');
	}
	const requestId = typeof input?.requestId === 'string' ? input.requestId.trim() : '';
	const body = typeof input?.body === 'string' ? input.body.trim() : '';
	if (!requestId) return problem(400, 'Anfrage-ID fehlt.');
	if (!body) return problem(400, 'Die Nachricht darf nicht leer sein.');
	if (body.length > MESSAGE_MAX_LENGTH) return problem(400, `Nachrichten dürfen höchstens ${MESSAGE_MAX_LENGTH} Zeichen lang sein.`);

	return forward(
		messagesEndpoint(requestId),
		{
			fetch,
			options: {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cookies.get('jwt_token')}` },
				body: JSON.stringify({ body })
			}
		},
		'Nachricht konnte nicht gesendet werden'
	);
}
