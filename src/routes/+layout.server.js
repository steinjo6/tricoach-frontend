import { AVATAR_EMOJI_COOKIE, isAllowedEmoji } from '#lib/avatar.js';
import { loadPreferences } from '#lib/server/preferences.js';
import { isDemoAccount } from '#lib/user.js';

export const load = async ({ locals, cookies, fetch }) => {
	const cookieEmoji = cookies.get(AVATAR_EMOJI_COOKIE);
	const preferences = locals.isAuthenticated ? await loadPreferences({ fetch, token: cookies.get('jwt_token') }) : null;
	const emoji = isAllowedEmoji(cookieEmoji) ? cookieEmoji : isAllowedEmoji(preferences?.avatarEmoji) ? preferences.avatarEmoji : '';
	return {
		user: locals.user || {},
		isAuthenticated: locals.isAuthenticated || false,
		isCoach: locals.isCoach || false,
		isAthlete: locals.isAthlete || false,
		isDemo: Boolean(locals.isAuthenticated) && isDemoAccount(locals.user),
		preferences,
		avatarEmoji: emoji
	};
};
