import { json, error } from '@sveltejs/kit';
import { getBackendUrl } from '#lib/server/config.js';
import { extractApiErrorMessage } from '#lib/server/api.js';

/** @type {import('./$types').RequestHandler} */
export async function POST({ request, cookies, fetch }) {
	const token = cookies.get('jwt_token');
	if (!token) {
		throw error(401, 'Nicht authentifiziert. Bitte zuerst über Auth0 einloggen.');
	}

	let payload;
	try {
		payload = await request.json();
	} catch {
		throw error(400, 'Ungültige Chat-Anfrage. Bitte versuche es erneut.');
	}

	const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
	if (!message) {
		throw error(400, 'Die Nachricht darf nicht leer sein.');
	}

	const backendUrl = getBackendUrl();
	let backendResponse;
	try {
		backendResponse = await fetch(`${backendUrl}/api/chat`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token}`
			},
			body: JSON.stringify({ message })
		});
	} catch {
		throw error(503, 'Der Chat-Dienst ist vorübergehend nicht erreichbar. Bitte versuche es erneut.');
	}

	if (!backendResponse.ok) {
		throw error(
			backendResponse.status,
			await extractApiErrorMessage(backendResponse, 'Der Chat konnte nicht antworten')
		);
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