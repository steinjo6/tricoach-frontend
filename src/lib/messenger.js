import { requestJson } from '#lib/http-client.js';

/** entspricht `@Size(max = 2000)` am Backend-DTO `CoachingMessageCreateDTO` */
export const MESSAGE_MAX_LENGTH = 2000;
export const PROPOSAL_MARKER = '📋 Einheitenvorschlag:';
const SPORTS = new Set(['SWIM', 'BIKE', 'RUN']);

/** @returns {{ body: string } | { error: string }} */
export function validateMessageBody(text) {
	const value = String(text ?? '').trim();
	if (!value) return { error: 'Bitte eine Nachricht eingeben.' };
	if (value.length > MESSAGE_MAX_LENGTH) return { error: `Nachrichten dürfen höchstens ${MESSAGE_MAX_LENGTH} Zeichen lang sein.` };
	return { body: value };
}

/**
 * Einheit als Entwurf vorschlagen. Der Vorschlag wird als strukturierter Text über den echten Messenger-Endpunkt
 * versendet; die Gegenseite kann ihn per Klick ins Planungsformular übernehmen.
 * @returns {{ body: string } | { error: string }}
 */
export function formatWorkoutProposal(draft) {
	const title = String(draft?.title ?? '').trim();
	const sportType = String(draft?.sportType ?? '').toUpperCase();
	const duration = Number(draft?.durationMinutes);
	const distance = draft?.distanceKm === '' || draft?.distanceKm == null ? 0 : Number(draft.distanceKm);
	const date = String(draft?.scheduledDate ?? '');
	const note = String(draft?.note ?? '').trim().replace(/\s+/g, ' ').slice(0, 300);

	if (!title) return { error: 'Bitte einen Titel für den Einheiten-Entwurf angeben.' };
	if (!SPORTS.has(sportType)) return { error: 'Bitte eine Sportart wählen.' };
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Bitte ein Datum wählen.' };
	if (!Number.isFinite(duration) || duration <= 0) return { error: 'Die Dauer muss grösser als 0 Minuten sein.' };
	if (!Number.isFinite(distance) || distance < 0) return { error: 'Die Distanz darf nicht negativ sein.' };

	const lines = [
		`${PROPOSAL_MARKER} ${title.replace(/\s+/g, ' ').slice(0, 120)}`,
		`Sportart: ${sportType}`,
		`Datum: ${date}`,
		`Dauer: ${duration} min`,
		`Distanz: ${distance} km`
	];
	if (note) lines.push(`Hinweis: ${note}`);
	return { body: lines.join('\n') };
}

/** Gegenstück zu `formatWorkoutProposal`; liefert null für normale Textnachrichten. */
export function parseWorkoutProposal(body) {
	const text = String(body ?? '');
	if (!text.startsWith(PROPOSAL_MARKER)) return null;
	const lines = text.split('\n');
	const field = (name) => lines.find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2).trim() ?? '';
	const title = lines[0].slice(PROPOSAL_MARKER.length).trim();
	const sportType = field('Sportart').toUpperCase();
	const scheduledDate = field('Datum');
	if (!title || !SPORTS.has(sportType) || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) return null;
	return {
		title,
		sportType,
		scheduledDate,
		durationMinutes: Math.round(parseFloat(field('Dauer'))) || '',
		distanceKm: parseFloat(field('Distanz')) || 0,
		description: field('Hinweis') || 'Vorschlag aus dem Messenger'
	};
}

/** Backend-Nachricht (`CoachingMessage`) → Anzeigeformat. */
export function normalizeMessage(raw) {
	return {
		id: String(raw?.id ?? ''),
		sender: raw?.senderEmail ?? '',
		senderRole: raw?.senderRole ?? '',
		text: String(raw?.body ?? ''),
		proposal: parseWorkoutProposal(raw?.body),
		createdAt: raw?.createdAt ?? ''
	};
}

/**
 * Der Messenger gilt als «nicht verfügbar», wenn der Endpunkt fehlt oder das Backend nicht antwortet.
 * 401/403 sind dagegen echte Antworten (Sitzung bzw. Berechtigung) und werden als Fehler angezeigt.
 */
export function isMessengerUnavailable(status) {
	return status === 0 || status === 404 || status === 405 || status === 408 || status === 501 || status >= 502;
}

const messagesUrl = (requestId) => `/coaching/messages?requestId=${encodeURIComponent(requestId)}`;

/**
 * Lädt die neuesten Nachrichten (älteste zuerst) über den Proxy `GET /coaching/messages`.
 * @returns {Promise<{ ok: true, messages: object[], hasMore: boolean, nextCursor: string | null } | { ok: false, unavailable: boolean, unauthorized: boolean, message: string }>}
 */
export async function fetchMessages(requestId, { cursor = '', limit = 50, ...request } = {}) {
	const query = `${messagesUrl(requestId)}&limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
	const result = await requestJson(query, request);
	if (!result.ok) {
		return {
			ok: false,
			unavailable: isMessengerUnavailable(result.status),
			unauthorized: result.unauthorized,
			message: result.message
		};
	}
	const items = Array.isArray(result.data?.items) ? result.data.items : [];
	return {
		ok: true,
		messages: items.map(normalizeMessage).reverse(),
		hasMore: Boolean(result.data?.hasMore),
		nextCursor: result.data?.nextCursor ?? null
	};
}

/** @returns {Promise<{ ok: true, message: object } | { ok: false, unavailable: boolean, unauthorized: boolean, message: string }>} */
export async function sendMessage(requestId, body, request = {}) {
	const result = await requestJson('/coaching/messages', { method: 'POST', body: { requestId, body }, ...request });
	if (!result.ok) {
		return {
			ok: false,
			unavailable: isMessengerUnavailable(result.status),
			unauthorized: result.unauthorized,
			message: result.message
		};
	}
	return { ok: true, message: normalizeMessage(result.data) };
}

/** Nachrichten (z. B. aus dem Polling oder «Ältere laden») ohne Duplikate chronologisch zusammenführen. */
export function mergeMessages(existing, incoming) {
	const known = new Set(existing.map((message) => message.id));
	return [...existing, ...incoming.filter((message) => !known.has(message.id))].sort(
		(a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || a.id.localeCompare(b.id)
	);
}
