export const DEFAULT_BACKEND_TIMEOUT_MS = 15_000;
export const UPLOAD_BACKEND_TIMEOUT_MS = 60_000;
export const CHAT_BACKEND_TIMEOUT_MS = 58_000;

/** Zeitlimit je Backend-Aufruf: KI-Chat und Datei-Uploads brauchen länger als normale Abfragen. */
export function backendTimeoutMs(request) {
	const { pathname } = new URL(request.url);
	if (pathname.endsWith('/api/chat')) return CHAT_BACKEND_TIMEOUT_MS;
	if ((request.headers.get('content-type') || '').includes('multipart/form-data')) return UPLOAD_BACKEND_TIMEOUT_MS;
	return DEFAULT_BACKEND_TIMEOUT_MS;
}

/**
 * Führt einen Request mit Timeout (AbortController) aus. Eine bereits gesetzte Abbruch-Signatur des
 * ursprünglichen Requests bleibt wirksam; der Timer wird immer im `finally` entfernt.
 */
export async function fetchWithTimeout(fetchImpl, request, timeoutMs = backendTimeoutMs(request)) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(new DOMException('Backend-Timeout', 'TimeoutError')), timeoutMs);
	const abortFromOrigin = () => controller.abort(request.signal.reason);
	if (request.signal?.aborted) abortFromOrigin();
	else request.signal?.addEventListener('abort', abortFromOrigin, { once: true });
	try {
		return await fetchImpl(new Request(request, { signal: controller.signal }));
	} finally {
		clearTimeout(timer);
		request.signal?.removeEventListener('abort', abortFromOrigin);
	}
}

/** Ob der Request ein Seitenaufruf bzw. ein klassisches Formular ist (kein Daten-/Fetch-Request des Clients). */
export function isDocumentRequest(event) {
	return (
		!event.isDataRequest &&
		!event.request.headers.has('x-sveltekit-action') &&
		(event.request.headers.get('accept') || '').includes('text/html')
	);
}
