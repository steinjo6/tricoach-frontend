import { getApiBaseUrl, readProblem } from '#lib/server/api.js';

const ENDPOINT = '/api/users/me/preferences';

/** Einstellungen des Nutzers (`GET /api/users/me/preferences`); bei Fehlern `null`, damit Seiten weiter funktionieren. */
export async function loadPreferences({ fetch, token }) {
	if (!token) return null;
	try {
		const response = await fetch(`${getApiBaseUrl()}${ENDPOINT}`, { headers: { Authorization: `Bearer ${token}` } });
		if (!response.ok) return null;
		const data = await response.json();
		return {
			displayName: typeof data?.displayName === 'string' ? data.displayName : '',
			avatarEmoji: typeof data?.avatarEmoji === 'string' ? data.avatarEmoji : '',
			language: typeof data?.language === 'string' ? data.language : ''
		};
	} catch (error) {
		console.warn('[PREFERENCES] Load failed:', error?.message || 'Backend unavailable.');
		return null;
	}
}

/**
 * Speichert die einfachen Felder (`PUT /api/users/me/preferences`).
 * @returns {Promise<{ ok: true } | { ok: false, status: number, message: string }>}
 */
export async function savePreferences({ fetch, token, preferences }) {
	try {
		const response = await fetch(`${getApiBaseUrl()}${ENDPOINT}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
			body: JSON.stringify(preferences)
		});
		if (response.ok) return { ok: true };
		const failure = await readProblem(response, 'Einstellungen konnten nicht gespeichert werden');
		return { ok: false, status: response.status, message: failure.message };
	} catch (error) {
		console.warn('[PREFERENCES] Save failed:', error?.message || 'Backend unavailable.');
		return { ok: false, status: 503, message: 'Backend nicht erreichbar. Bitte versuche es erneut.' };
	}
}
