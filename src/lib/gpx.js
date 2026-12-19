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
