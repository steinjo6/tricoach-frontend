import { fail } from '@sveltejs/kit';
import { AVATAR_EMOJI_COOKIE, isAllowedEmoji } from '#lib/avatar.js';
import { mergePreferences, validatePreferenceInput } from '#lib/preferences.js';
import { loadPreferences, savePreferences } from '#lib/server/preferences.js';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function load({ fetch, cookies, locals }) {
	const preferences = locals.isAuthenticated ? await loadPreferences({ fetch, token: cookies.get('jwt_token') }) : null;
	return { preferences, preferencesAvailable: preferences !== null };
}

/** Speichert die einfachen Felder; die nicht geänderten Werte werden aus den bestehenden Einstellungen übernommen. */
async function persist({ fetch, cookies }, changes) {
	const token = cookies.get('jwt_token');
	const current = await loadPreferences({ fetch, token });
	if (current === null) return { ok: false, status: 503, message: 'Die Einstellungen sind momentan nicht erreichbar.' };
	return savePreferences({ fetch, token, preferences: mergePreferences(current, changes) });
}

/**
 * Das Emoji wird zusätzlich als Cookie gespeichert, damit es auch ohne erreichbare Einstellungen angezeigt wird.
 * Das Profilbild liegt weiterhin nur im Browser (siehe Konto-Seite).
 */
export const actions = {
	setEmoji: async (event) => {
		const { request, cookies, locals } = event;
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'setEmoji', success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
		}
		const emoji = (await request.formData()).get('emoji')?.toString() || '';
		if (!isAllowedEmoji(emoji)) {
			return fail(400, { action: 'setEmoji', success: false, message: 'Bitte ein Emoji aus der Auswahl wählen.' });
		}
		const result = await persist(event, { avatarEmoji: emoji });
		if (!result.ok) {
			return fail(result.status, { action: 'setEmoji', success: false, message: result.message });
		}
		cookies.set(AVATAR_EMOJI_COOKIE, emoji, {
			path: '/',
			maxAge: ONE_YEAR_SECONDS,
			sameSite: 'lax',
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production'
		});
		return { action: 'setEmoji', success: true, message: 'Avatar gespeichert.' };
	},

	clearAvatar: async (event) => {
		const { cookies, locals } = event;
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'clearAvatar', success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
		}
		const result = await persist(event, { avatarEmoji: '' });
		if (!result.ok) {
			return fail(result.status, { action: 'clearAvatar', success: false, message: result.message });
		}
		cookies.delete(AVATAR_EMOJI_COOKIE, { path: '/' });
		return { action: 'clearAvatar', success: true, message: 'Avatar zurückgesetzt.' };
	},

	savePreferences: async (event) => {
		const { request, locals } = event;
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'savePreferences', success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
		}
		const formData = await request.formData();
		const input = validatePreferenceInput({
			displayName: formData.get('displayName')?.toString(),
			language: formData.get('language')?.toString()
		});
		if ('error' in input) return fail(400, { action: 'savePreferences', success: false, message: input.error });

		const result = await persist(event, input);
		if (!result.ok) return fail(result.status, { action: 'savePreferences', success: false, message: result.message });
		return { action: 'savePreferences', success: true, message: 'Profil gespeichert.' };
	}
};
