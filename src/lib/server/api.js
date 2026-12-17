import { env } from '$env/dynamic/public';

export const DEFAULT_API_BASE_URL =
	'https://tricoach-backend-steinjo6-e4gad5b5b9e4cfdd.belgiumcentral-01.azurewebsites.net';

export function getApiBaseUrl() {
	return env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
}

/**
 * Extracts a human-readable error message from a Spring Boot ProblemDetail (RFC 9457)
 * or plain text / JSON response, falling back to a clear status-aware default.
 */
export async function extractApiErrorMessage(response, fallbackMessage) {
	const status = response.status;
	try {
		const text = await response.text();
		if (text) {
			try {
				const parsed = JSON.parse(text);
				if (typeof parsed?.detail === 'string' && parsed.detail.trim()) {
					return parsed.detail.trim();
				}
				if (typeof parsed?.message === 'string' && parsed.message.trim()) {
					return parsed.message.trim();
				}
				if (typeof parsed?.title === 'string' && parsed.title.trim()) {
					return `${parsed.title.trim()} (${status})`;
				}
			} catch {
				// plain text response
				if (text.trim().length > 0 && text.trim().length < 400) {
					return text.trim();
				}
			}
		}
	} catch {
		// ignore body read errors
	}

	if (status === 401) return 'Nicht autorisiert (401). Bitte erneut einloggen.';
	if (status === 403) return 'Keine Berechtigung für diese Aktion (403).';
	if (status === 404) return 'Eintrag wurde nicht gefunden (404).';
	if (status === 409) return 'Konflikt: Eintrag ist noch verknüpft oder Zustand nicht zulässig (409).';
	if (status === 400) return 'Ungültige Eingabedaten (400).';
	return fallbackMessage ? `${fallbackMessage} (${status}).` : `Anfrage fehlgeschlagen (${status}).`;
}
