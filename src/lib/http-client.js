export const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;
export const SESSION_EXPIRED_HEADER = 'x-session-expired';
export const LOGIN_EXPIRED_URL = '/login?expired=1';

/**
 * JSON-Request mit Timeout (AbortController). Das Ergebnis ist immer ein Objekt, es wird nie geworfen;
 * der Timer wird in jedem Fall im `finally` aufgeräumt, damit keine Ladezustände hängen bleiben.
 * @returns {Promise<{ ok: true, status: number, data: any } | { ok: false, status: number, message: string, timedOut: boolean, unauthorized: boolean }>}
 */
export async function requestJson(
	url,
	{ method = 'GET', body, headers = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, fetchImpl = globalThis.fetch } = {}
) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const response = await fetchImpl(url, {
			method,
			headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
			signal: controller.signal
		});
		let data = null;
		try {
			data = await response.json();
		} catch {
			// Antwort ohne JSON-Body
		}
		if (response.ok) return { ok: true, status: response.status, data };
		const unauthorized = response.status === 401;
		return {
			ok: false,
			status: response.status,
			message: unauthorized
				? 'Deine Sitzung ist abgelaufen. Bitte erneut anmelden.'
				: data?.message || data?.detail || `Anfrage fehlgeschlagen (${response.status}).`,
			timedOut: false,
			unauthorized
		};
	} catch (error) {
		const timedOut = error?.name === 'AbortError';
		return {
			ok: false,
			status: timedOut ? 408 : 0,
			message: timedOut
				? 'Die Anfrage hat zu lange gedauert (Timeout). Bitte erneut versuchen.'
				: 'Keine Verbindung zum TriCoach-Server. Bitte erneut versuchen.',
			timedOut,
			unauthorized: false
		};
	} finally {
		clearTimeout(timer);
	}
}

/**
 * Ersetzt `window.fetch` so, dass Antworten mit `x-session-expired` (setzt der Server nach einem 401 des Backends)
 * sofort zum Re-Login führen, statt dass die Oberfläche ohne Rückmeldung stehen bleibt.
 * @returns {() => void} Funktion zum Wiederherstellen des ursprünglichen `fetch`.
 */
export function installSessionGuard(win, onExpired) {
	const original = win.fetch;
	let triggered = false;
	win.fetch = async (...args) => {
		const response = await original.apply(win, args);
		if (!triggered && response?.headers?.get?.(SESSION_EXPIRED_HEADER)) {
			triggered = true;
			onExpired();
		}
		return response;
	};
	return () => {
		win.fetch = original;
	};
}
