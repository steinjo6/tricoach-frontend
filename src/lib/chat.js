import { requestJson } from '#lib/http-client.js';

export const CHAT_TIMEOUT_MS = 60_000;
export const MAX_AUTO_RETRIES = 2;
export const MAX_DESCRIPTION_LENGTH = 10_000;
export const DEFAULT_DURATION_MINUTES = 60;

/**
 * Statuscode 0 steht für einen Netzwerkfehler im Browser. Timeouts (408/504) werden nicht automatisch wiederholt,
 * da jeder Versuch bis zu einer Minute dauert; der Nutzer entscheidet per «Erneut versuchen».
 */
export function isAutoRetryable(status) {
	return status === 0 || status === 502;
}

export function autoRetryDelayMs(attempt) {
	return attempt <= 1 ? 1000 : 2500;
}

/** Wartezeit vor dem manuellen Wiederholen; der erste Versuch ist sofort möglich. */
export function manualRetryDelayMs(consecutiveFailures) {
	const steps = [0, 2000, 5000, 10000];
	return steps[Math.min(Math.max(consecutiveFailures, 1) - 1, steps.length - 1)];
}

/**
 * Bündelt die Fehlerdaten für den Bereich «Technische Details».
 * @param {{ status?: number, message?: string, detail?: string | null, title?: string | null, timestamp?: string }} error
 */
export function buildDiagnostics(error, now = new Date()) {
	return {
		status: error?.status ?? 0,
		title: error?.title ?? null,
		detail: error?.detail ?? error?.message ?? null,
		timestamp: error?.timestamp || now.toISOString()
	};
}

export function userFacingMessage(status, message) {
	if (status === 0) return 'Keine Verbindung zum TriCoach-Server. Bitte Internetverbindung prüfen und erneut versuchen.';
	if (status === 408 || status === 504) return 'Die Anfrage hat zu lange gedauert (Timeout). Bitte erneut versuchen oder die Frage kürzer formulieren.';
	if (status === 401) return 'Deine Sitzung ist abgelaufen. Bitte erneut anmelden.';
	return message || `Anfrage fehlgeschlagen (${status}).`;
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function attemptChat(fetchImpl, message, timeoutMs) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl('/chat', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ message }),
			signal: controller.signal
		});
		let data = null;
		try {
			data = await response.json();
		} catch {
			// Antwort ohne JSON-Body, z. B. Proxy-Fehlerseite
		}
		if (!response.ok) {
			const status = response.status;
			return {
				ok: false,
				error: {
					status,
					message: userFacingMessage(status, data?.message || data?.detail),
					title: data?.title ?? null,
					detail: data?.detail ?? data?.message ?? null,
					timestamp: data?.timestamp || new Date().toISOString()
				}
			};
		}
		if (typeof data?.reply !== 'string') {
			return {
				ok: false,
				error: { status: 502, message: 'Der Chat hat eine unerwartete Antwort geliefert.', title: null, detail: 'Antwort ohne Feld «reply».', timestamp: new Date().toISOString() }
			};
		}
		return { ok: true, reply: data.reply };
	} catch (error) {
		const timedOut = error?.name === 'AbortError';
		const status = timedOut ? 408 : 0;
		return {
			ok: false,
			error: {
				status,
				message: userFacingMessage(status),
				title: timedOut ? 'Timeout' : 'Netzwerkfehler',
				detail: timedOut ? `Keine Antwort innerhalb von ${Math.round(timeoutMs / 1000)} Sekunden.` : (error?.message ?? null),
				timestamp: new Date().toISOString()
			}
		};
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Sendet eine Chat-Nachricht mit Timeout und automatischem Retry (Backoff) bei Netzwerkfehlern.
 * @returns {Promise<{ ok: true, reply: string, attempts: number } | { ok: false, error: object, attempts: number }>}
 */
export async function requestChatReply(message, { fetchImpl = globalThis.fetch, timeoutMs = CHAT_TIMEOUT_MS, sleep = defaultSleep, onRetry } = {}) {
	let attempts = 0;
	for (;;) {
		attempts += 1;
		const result = await attemptChat(fetchImpl, message, timeoutMs);
		if (result.ok || !isAutoRetryable(result.error.status) || attempts > MAX_AUTO_RETRIES) {
			return { ...result, attempts };
		}
		onRetry?.(attempts);
		await sleep(autoRetryDelayMs(attempts));
	}
}

const SPORT_PATTERNS = [
	['SWIM', /schwimm|swim|freistil/i],
	['BIKE', /\brad\b|radfahr|bike|velo|cycling/i],
	['RUN', /lauf|run\b|jogging|intervall/i]
];

/** Heuristische Entwurfsdaten aus einer KI-Antwort; die Beschreibung enthält die vollständige Antwort. */
export function extractDraft(replyText, userText = '') {
	const text = `${replyText}\n${userText}`;
	const sport = SPORT_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'RUN';
	const km = /(\d+(?:[.,]\d+)?)\s*km/i.exec(replyText)?.[1];
	const minutes = /(\d{2,3})\s*(?:min\b|minuten)/i.exec(replyText)?.[1];
	const heading = /^#{1,3}\s+(.+)$/m.exec(replyText)?.[1] ?? /\*\*([^*]{4,80})\*\*/.exec(replyText)?.[1];
	return {
		title: (heading || `KI-Entwurf ${sport === 'SWIM' ? 'Schwimmen' : sport === 'BIKE' ? 'Rad' : 'Lauf'}`).replace(/[:：]\s*$/, '').slice(0, 120),
		sportType: sport,
		distanceKm: km ? Number(km.replace(',', '.')) : '',
		durationMinutes: minutes ? Number(minutes) : '',
		description: String(replyText ?? '').trim().slice(0, MAX_DESCRIPTION_LENGTH)
	};
}

/**
 * Aktions-Chips unter einer Assistentenantwort. `href`-Chips sind Deep-Links, `prompt`-Chips senden eine Rückfrage.
 */
export function suggestChatActions(replyText, userText = '') {
	const reply = String(replyText ?? '');
	if (!reply.trim()) return [];
	const actions = [];

	const proposalId = /(?:proposal|vorschlag|adaptation)[^\n]{0,40}?\b([0-9a-f]{24})\b/i.exec(reply)?.[1];
	if (proposalId) {
		actions.push({ id: 'review-proposal', label: 'Vorschlag prüfen', href: `/proposals?id=${proposalId}` });
	}

	const draft = extractDraft(reply, userText);
	const structuredWorkout =
		/^#{1,3}\s+.+$/m.test(reply) &&
		/(?:\d+(?:[.,]\d+)?\s*km|\d{2,3}\s*(?:min\b|minuten))/i.test(reply);
	if (/trainingsplan|trainingseinheit|einheit|workout|entwurf|\bplan\b/i.test(reply) || structuredWorkout) {
		actions.push({ id: 'create-workout', label: 'Einheit direkt erstellen', draft });
		actions.push({ id: 'ask-details', label: 'Details dazu', prompt: 'Bitte erkläre den letzten Vorschlag im Detail (Aufbau, Intensität, Erholung).' });
	}

	if (/ermüd|schmerz|erschöpf|regenerativ|anpass/i.test(reply) && !proposalId) {
		actions.push({ id: 'ask-adaptation', label: 'Anpassung vorschlagen lassen', prompt: 'Schlage mir eine regenerative Anpassung meiner nächsten geplanten Einheit vor.' });
	}
	return actions;
}

const VALID_SPORTS = new Set(['SWIM', 'BIKE', 'RUN']);

/**
 * Bereitet einen KI-Entwurf für `POST /api/workout/me` auf. Fehlende Angaben werden ergänzt (Dauer 60 min,
 * Distanz 0 km, Datum heute) und in `assumed` benannt, damit die Oberfläche sie transparent anzeigen kann.
 * @returns {{ payload: object, assumed: string[] } | { error: string }}
 */
export function buildWorkoutPayload(draft, today = new Date().toISOString().slice(0, 10)) {
	const title = String(draft?.title ?? '').trim().slice(0, 120);
	if (!title) return { error: 'Der KI-Vorschlag enthält keinen Titel.' };
	const sportType = String(draft?.sportType ?? '').toUpperCase();
	if (!VALID_SPORTS.has(sportType)) return { error: 'Der KI-Vorschlag enthält keine gültige Sportart.' };

	const assumed = [];
	let durationMinutes = Number(draft?.durationMinutes);
	if (draft?.durationMinutes === '' || draft?.durationMinutes == null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
		durationMinutes = DEFAULT_DURATION_MINUTES;
		assumed.push(`Dauer ${DEFAULT_DURATION_MINUTES} min`);
	}
	let distanceKm = Number(draft?.distanceKm);
	if (draft?.distanceKm === '' || draft?.distanceKm == null || !Number.isFinite(distanceKm) || distanceKm < 0) {
		distanceKm = 0;
		assumed.push('Distanz 0 km');
	}
	const scheduledDate = /^\d{4}-\d{2}-\d{2}$/.test(String(draft?.scheduledDate ?? '')) ? draft.scheduledDate : today;
	return {
		payload: {
			title,
			description: String(draft?.description ?? '').trim().slice(0, MAX_DESCRIPTION_LENGTH),
			sportType,
			durationMinutes,
			distanceKm,
			scheduledDate
		},
		assumed
	};
}

/**
 * Legt die Einheit direkt über den Proxy `POST /workouts/create` (→ Backend `POST /api/workout/me`) an.
 * @returns {Promise<{ ok: true, workout: object, assumed: string[] } | { ok: false, message: string, unauthorized: boolean }>}
 */
export async function createWorkoutFromDraft(draft, options = {}) {
	const built = buildWorkoutPayload(draft, options.today);
	if ('error' in built) return { ok: false, message: built.error, unauthorized: false };
	const result = await requestJson('/workouts/create', { method: 'POST', body: built.payload, ...options.request });
	if (!result.ok) return { ok: false, message: result.message, unauthorized: result.unauthorized };
	return { ok: true, workout: result.data, assumed: built.assumed };
}
