export const MESSAGE_MAX_LENGTH = 1000;
const MAX_STORED_MESSAGES = 200;
const SPORTS = new Set(['SWIM', 'BIKE', 'RUN']);

export function threadKey(requestId) {
	return `tricoach.thread.${requestId}`;
}

function newId(now) {
	return `m-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** @returns {{ message: object } | { error: string }} */
export function createTextMessage(text, sender, now = new Date()) {
	const value = String(text ?? '').trim();
	if (!value) return { error: 'Bitte eine Nachricht eingeben.' };
	if (value.length > MESSAGE_MAX_LENGTH) return { error: `Nachrichten dürfen höchstens ${MESSAGE_MAX_LENGTH} Zeichen lang sein.` };
	return { message: { id: newId(now), type: 'text', sender, text: value, createdAt: now.toISOString() } };
}

/**
 * Einheit als Entwurf vorschlagen. Es wird nichts am Backend angelegt; der Coach übernimmt den Entwurf
 * über das Planungsformular unter «Einheiten».
 */
export function createWorkoutProposal(draft, sender, now = new Date()) {
	const title = String(draft?.title ?? '').trim();
	const sportType = String(draft?.sportType ?? '').toUpperCase();
	const duration = Number(draft?.durationMinutes);
	const distance = draft?.distanceKm === '' || draft?.distanceKm == null ? null : Number(draft.distanceKm);
	const date = String(draft?.scheduledDate ?? '');

	if (!title) return { error: 'Bitte einen Titel für den Einheiten-Entwurf angeben.' };
	if (!SPORTS.has(sportType)) return { error: 'Bitte eine Sportart wählen.' };
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Bitte ein Datum wählen.' };
	if (!Number.isFinite(duration) || duration <= 0) return { error: 'Die Dauer muss grösser als 0 Minuten sein.' };
	if (distance !== null && (!Number.isFinite(distance) || distance < 0)) return { error: 'Die Distanz darf nicht negativ sein.' };

	return {
		message: {
			id: newId(now),
			type: 'workout',
			sender,
			text: String(draft?.note ?? '').trim().slice(0, 300),
			workout: { title: title.slice(0, 120), sportType, scheduledDate: date, durationMinutes: duration, distanceKm: distance ?? 0 },
			createdAt: now.toISOString()
		}
	};
}

export function loadThread(storage, key) {
	try {
		const parsed = JSON.parse(storage?.getItem(key) ?? '[]');
		return Array.isArray(parsed)
			? parsed.filter((item) => item && typeof item.id === 'string' && (item.type === 'text' || item.type === 'workout'))
			: [];
	} catch {
		return [];
	}
}

/** @returns {boolean} false, wenn der Browser-Speicher nicht verfügbar oder voll ist. */
export function saveThread(storage, key, messages) {
	try {
		storage.setItem(key, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
		return true;
	} catch {
		return false;
	}
}

export function appendMessage(messages, message) {
	return [...messages, message].slice(-MAX_STORED_MESSAGES);
}
