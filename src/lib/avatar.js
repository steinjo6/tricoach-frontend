export const AVATAR_EMOJI_COOKIE = 'tc_avatar_emoji';
export const AVATAR_IMAGE_STORAGE_KEY = 'tricoach.avatar.image';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const AVATAR_EMOJIS = [
	'🏊', '🚴', '🏃', '🏅', '🏆', '💪', '⚡', '🔥',
	'🌊', '⛰️', '🚀', '🦈', '🐺', '🦅', '🐯', '🦊',
	'🧠', '❤️', '☀️', '🌈', '🎯', '🥇', '🧘', '😎'
];

export function isAllowedEmoji(value) {
	return typeof value === 'string' && AVATAR_EMOJIS.includes(value);
}

/**
 * @param {{ type?: string, size?: number } | null | undefined} file
 * @returns {string | null} Fehlermeldung oder null.
 */
export function validateAvatarFile(file) {
	if (!file || typeof file === 'string') return 'Bitte ein Bild auswählen.';
	if (!AVATAR_TYPES.includes(String(file.type || '').toLowerCase())) {
		return 'Nur PNG-, JPEG- oder WebP-Bilder sind erlaubt.';
	}
	if (!file.size) return 'Das Bild ist leer.';
	if (file.size > MAX_AVATAR_BYTES) {
		return `Das Bild ist zu gross (max. ${MAX_AVATAR_BYTES / 1024 / 1024} MB).`;
	}
	return null;
}

/** Nur selbst erzeugte, verkleinerte Bild-Data-URLs akzeptieren (kein beliebiger Inhalt im Profil). */
export function isSafeAvatarDataUrl(value) {
	return typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 400_000;
}
