import { json } from '@sveltejs/kit';
import { getBackendUrl } from '#lib/server/config.js';
import { readProblem } from '#lib/server/api.js';

const BACKEND_TIMEOUT_MS = 55_000;

/** Einheitlicher Fehler-Body für den Chat-Client: Nutzer-Text plus Diagnosefelder. */
function problem(status, message, extra = {}) {
	return json(
		{ message, status, title: extra.title ?? null, detail: extra.detail ?? message, timestamp: new Date().toISOString() },
		{ status }
	);
}

/** @type {import('./$types').RequestHandler} */
export async function POST({ request, cookies, fetch }) {
	const token = cookies.get('jwt_token');
	if (!token) {
		return problem(401, 'Nicht authentifiziert. Bitte zuerst über Auth0 einloggen.');
	}

	let payload;
	try {
		payload = await request.json();
	} catch {
		return problem(400, 'Ungültige Chat-Anfrage. Bitte versuche es erneut.');
	}

	const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
	if (!message) {
		return problem(400, 'Die Nachricht darf nicht leer sein.');
	}

	let backendResponse;
	try {
		backendResponse = await fetch(`${getBackendUrl()}/api/chat`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			},
			body: JSON.stringify({ message }),
			signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS)
		});
	} catch (error) {
		if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
			return problem(504, 'Der KI-Dienst hat nicht rechtzeitig geantwortet (Timeout). Bitte erneut versuchen.', {
				title: 'Gateway Timeout'
			});
		}
		return problem(503, 'Der Chat-Dienst ist vorübergehend nicht erreichbar. Bitte versuche es erneut.', {
			title: 'Service Unavailable'
		});
	}

	if (!backendResponse.ok) {
		const failure = await readProblem(backendResponse, 'Der Chat konnte nicht antworten');
		return problem(backendResponse.status, failure.message, { title: failure.title, detail: failure.detail ?? failure.message });
	}

	const rawText = await backendResponse.text();
	let reply = rawText;

	try {
		const parsed = JSON.parse(rawText);
		reply = parsed.reply ?? parsed.response ?? parsed.message ?? parsed.content ?? rawText;
	} catch {
		// Fallback, falls /api/chat direkt einen reinen String zurückgibt
	}

	return json({ reply });
}
