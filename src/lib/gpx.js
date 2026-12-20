// entspricht spring.servlet.multipart.max-file-size (Backend) und BODY_SIZE_LIMIT (Dockerfile)
export const MAX_GPX_BYTES = 15 * 1024 * 1024;

const BROKEN_XML = 'Die GPX-Datei enthält fehlerhaftes XML und kann nicht gelesen werden.';

/**
 * Prüft Name, Typ und Grösse einer GPX-Datei, bevor sie gelesen oder hochgeladen wird.
 * @param {{ name?: string, size?: number, type?: string } | null | undefined} file
 * @returns {string | null} Fehlermeldung oder null, wenn die Datei zulässig ist.
 */
export function validateGpxFile(file) {
	if (!file || typeof file === 'string') return 'Bitte eine GPX-Datei auswählen.';
	const name = String(file.name || '').toLowerCase();
	const type = String(file.type || '').toLowerCase();
	if (!name.endsWith('.gpx') && !type.includes('gpx')) {
		return 'Falsche Datei: Bitte eine GPX-Datei (.gpx) auswählen.';
	}
	if (!file.size) return 'Die GPX-Datei ist leer.';
	if (file.size > MAX_GPX_BYTES) {
		return `Die GPX-Datei ist zu gross (max. ${MAX_GPX_BYTES / 1024 / 1024} MB).`;
	}
	return null;
}

/**
 * Leichtgewichtige Wohlgeformtheitsprüfung (Tag-Balance, Wurzelelement `gpx`), die im Browser
 * und auf dem Server identisch läuft. Die fachliche Auswertung bleibt beim Backend.
 * @param {string} text
 * @returns {string | null} Fehlermeldung oder null.
 */
export function checkGpxXml(text) {
	const source = String(text ?? '').replace(/^\uFEFF/, '');
	if (!source.trim()) return 'Die GPX-Datei ist leer.';
	if (/<!DOCTYPE/i.test(source)) {
		return 'GPX-Dateien mit DOCTYPE werden aus Sicherheitsgründen nicht akzeptiert.';
	}

	const pattern =
		/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/)?([A-Za-z_][\w:.-]*)((?:"[^"]*"|'[^']*'|[^<>"'])*?)(\/)?>/g;
	const stack = [];
	let root = null;
	let rootClosed = false;
	let last = 0;
	let match;

	while ((match = pattern.exec(source))) {
		const between = source.slice(last, match.index);
		if (between.includes('<')) return BROKEN_XML;
		if ((stack.length === 0 || rootClosed) && between.trim()) return BROKEN_XML;
		last = pattern.lastIndex;

		const [, closing, name, , selfClosing] = match;
		if (!name) continue; // Kommentar, CDATA oder Processing Instruction

		if (closing) {
			if (stack.pop() !== name) return BROKEN_XML;
			if (stack.length === 0) rootClosed = true;
			continue;
		}
		if (rootClosed) return BROKEN_XML;
		if (root === null) root = name;
		if (selfClosing) {
			if (stack.length === 0) rootClosed = true;
		} else {
			stack.push(name);
		}
	}

	if (source.slice(last).includes('<') || (source.slice(last).trim() && !rootClosed)) return BROKEN_XML;
	if (stack.length > 0 || root === null) return BROKEN_XML;
	if (root !== 'gpx') return 'Falsche Datei: Das Wurzelelement <gpx> fehlt.';
	return null;
}

const EARTH_RADIUS_KM = 6371.0088;

function haversineKm(a, b) {
	const rad = (deg) => (deg * Math.PI) / 180;
	const dLat = rad(b.lat - a.lat);
	const dLon = rad(b.lon - a.lon);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
	return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Grobe Kennzahlen eines GPX-Tracks (Distanz, Dauer, Datum), um eine spontane Einheit vor dem Upload
 * sinnvoll anzulegen. Die massgebliche Auswertung bleibt beim Backend.
 * @param {string} xml bereits mit `checkGpxXml` geprüfter Inhalt
 * @returns {{ distanceKm: number, durationMinutes: number | null, startDate: string | null, pointCount: number }}
 */
export function summarizeGpx(xml) {
	const points = [];
	const pattern = /<trkpt\b([^>]*?)(\/>|>([\s\S]*?)<\/trkpt>)/g;
	let match;
	while ((match = pattern.exec(String(xml ?? '')))) {
		const lat = Number(/\blat\s*=\s*["']([^"']+)["']/.exec(match[1])?.[1]);
		const lon = Number(/\blon\s*=\s*["']([^"']+)["']/.exec(match[1])?.[1]);
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
		const rawTime = /<time>\s*([^<\s]+)\s*<\/time>/.exec(match[3] ?? '')?.[1];
		const time = rawTime ? Date.parse(rawTime) : NaN;
		points.push({ lat, lon, time: Number.isFinite(time) ? time : null });
	}

	let distanceKm = 0;
	for (let i = 1; i < points.length; i++) distanceKm += haversineKm(points[i - 1], points[i]);

	const times = points.map((point) => point.time).filter((time) => time !== null);
	const durationMs = times.length > 1 ? Math.max(...times) - Math.min(...times) : 0;
	return {
		distanceKm: Math.round(distanceKm * 100) / 100,
		durationMinutes: durationMs > 0 ? Math.max(1, Math.round(durationMs / 60000)) : null,
		startDate: times.length > 0 ? new Date(Math.min(...times)).toISOString().slice(0, 10) : null,
		pointCount: points.length
	};
}
