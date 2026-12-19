import { AVATAR_EMOJI_COOKIE, isAllowedEmoji } from '#lib/avatar.js';
import { isDemoAccount } from '#lib/user.js';

export const load = async ({ locals, cookies }) => {
	const avatarEmoji = cookies.get(AVATAR_EMOJI_COOKIE);
	return {
		user: locals.user || {},
		isAuthenticated: locals.isAuthenticated || false,
		isCoach: locals.isCoach || false,
		isAthlete: locals.isAthlete || false,
		isDemo: Boolean(locals.isAuthenticated) && isDemoAccount(locals.user),
		avatarEmoji: isAllowedEmoji(avatarEmoji) ? avatarEmoji : ''
	};
};