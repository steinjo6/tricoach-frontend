import { json } from '@sveltejs/kit';
import { getApiBaseUrl, readProblem } from '#lib/server/api.js';
import { MAX_DESCRIPTION_LENGTH } from '#lib/chat.js';

const SPORTS = new Set(['SWIM', 'BIKE', 'RUN']);

function problem(status, message) {
	return json({ message, status }, { status });
}

/**
 * Legt eine eigene Einheit direkt an (z. B. aus einem KI-Vorschlag). Die vollständige Beschreibung wird unverändert
 * an `POST /api/workout/me` weitergereicht.
 * @type {import('./$types').RequestHandler}
 */
export async function POST({ request, fetch, cookies, locals }) {
	if (!locals.isAuthenticated) return problem(401, 'Nicht angemeldet. Bitte erneut einloggen.');
	if (!locals.isAthlete && !locals.isCoach) return problem(403, 'Keine Berechtigung zum Erstellen eigener Einheiten.');

	let input;
	try {
		input = await request.json();
	} catch {
		return problem(400, 'Ungültige Anfrage.');
	}

	const title = typeof input?.title === 'string' ? input.title.trim() : '';
	const description = typeof input?.description === 'string' ? input.description.trim() : '';
	const sportType = typeof input?.sportType === 'string' ? input.sportType.toUpperCase() : '';
	const durationMinutes = Number(input?.durationMinutes);
	const distanceKm = Number(input?.distanceKm ?? 0);
	const scheduledDate = typeof input?.scheduledDate === 'string' ? input.scheduledDate.trim() : '';

	if (
		!title ||
		!SPORTS.has(sportType) ||
		!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) ||
		!Number.isFinite(durationMinutes) ||
		durationMinutes <= 0 ||
		!Number.isFinite(distanceKm) ||
		distanceKm < 0 ||
		description.length > MAX_DESCRIPTION_LENGTH
	) {
		return problem(400, 'Bitte Titel, Sportart, Datum, eine gültige Dauer (> 0 Min.) und Distanz (>= 0 km) angeben.');
	}

	try {
		const response = await fetch(`${getApiBaseUrl()}/api/workout/me`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cookies.get('jwt_token')}` },
			body: JSON.stringify({ title, description, sportType, durationMinutes, distanceKm, scheduledDate })
		});
		if (!response.ok) {
			const failure = await readProblem(response, 'Einheit konnte nicht erstellt werden');
			return problem(response.status, failure.message);
		}
		return json(await response.json(), { status: 201 });
	} catch (error) {
		console.error('[WORKOUTS] Direct create failed:', error?.message || 'Backend unavailable.');
		return problem(503, 'Backend nicht erreichbar. Bitte versuche es erneut.');
	}
}
