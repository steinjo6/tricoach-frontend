import { DEFAULT_BACKEND_URL, getBackendUrl } from '#lib/server/config.js';

export const DEFAULT_API_BASE_URL = DEFAULT_BACKEND_URL;

export function getApiBaseUrl() {
	return getBackendUrl();
}

/**
 * Liest eine Spring-Boot-ProblemDetail-Antwort (RFC 9457) bzw. Klartext-/JSON-Antwort aus.
 * Liefert zusätzlich die Rohfelder (title/detail) für Diagnoseansichten.
 */
export async function readProblem(response, fallbackMessage) {
	const status = response.status;
	let title = null;
	let detail = null;
	let message = null;

	try {
		const text = await response.text();
		if (text) {
			try {
				const parsed = JSON.parse(text);
				title = typeof parsed?.title === 'string' && parsed.title.trim() ? parsed.title.trim() : null;
				detail = typeof parsed?.detail === 'string' && parsed.detail.trim() ? parsed.detail.trim() : null;
				if (detail) {
					message = detail;
				} else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
					message = parsed.message.trim();
				} else if (title) {
					message = `${title} (${status})`;
				}
			} catch {
				// plain text response
				if (text.trim().length > 0 && text.trim().length < 400) {
					message = text.trim();
					detail = message;
				}
			}
		}
	} catch {
		// ignore body read errors
	}

	return { status, title, detail, message: message ?? statusFallbackMessage(status, fallbackMessage) };
}

function statusFallbackMessage(status, fallbackMessage) {
	if (status === 401) return 'Nicht autorisiert (401). Bitte erneut einloggen.';
	if (status === 403) return 'Keine Berechtigung für diese Aktion (403).';
	if (status === 404) return 'Eintrag wurde nicht gefunden (404).';
	if (status === 409) return 'Konflikt: Eintrag ist noch verknüpft oder Zustand nicht zulässig (409).';
	if (status === 400) return 'Ungültige Eingabedaten (400).';
	if (status === 413) return 'Die Datei ist zu gross für den Server (413).';
	if (status === 503) return 'Der Dienst ist vorübergehend nicht verfügbar. Bitte versuche es erneut (503).';
	return fallbackMessage ? `${fallbackMessage} (${status}).` : `Anfrage fehlgeschlagen (${status}).`;
}

/**
 * Extracts a human-readable error message from a Spring Boot ProblemDetail (RFC 9457)
 * or plain text / JSON response, falling back to a clear status-aware default.
 */
export async function extractApiErrorMessage(response, fallbackMessage) {
	return (await readProblem(response, fallbackMessage)).message;
}