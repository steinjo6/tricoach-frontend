import { fail } from '@sveltejs/kit';
import { AVATAR_EMOJI_COOKIE, isAllowedEmoji } from '#lib/avatar.js';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Das Backend besitzt keinen Profil-Endpunkt für Avatare. Das Emoji wird daher als
 * Präferenz-Cookie gespeichert (Profilbilder liegen nur im Browser, siehe Konto-Seite).
 */
export const actions = {
	setEmoji: async ({ request, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'setEmoji', success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
		}
		const emoji = (await request.formData()).get('emoji')?.toString() || '';
		if (!isAllowedEmoji(emoji)) {
			return fail(400, { action: 'setEmoji', success: false, message: 'Bitte ein Emoji aus der Auswahl wählen.' });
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

	clearAvatar: async ({ cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'clearAvatar', success: false, message: 'Nicht eingeloggt. Bitte erneut anmelden.' });
		}
		cookies.delete(AVATAR_EMOJI_COOKIE, { path: '/' });
		return { action: 'clearAvatar', success: true, message: 'Avatar zurückgesetzt.' };
	}
};
