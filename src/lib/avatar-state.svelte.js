import { AVATAR_IMAGE_STORAGE_KEY, isSafeAvatarDataUrl } from '#lib/avatar.js';

/** Client-seitig gehaltenes Profilbild (kein Backend-Endpunkt vorhanden); pro E-Mail im localStorage. */
export const avatarState = $state({ image: '', owner: '' });

function storageKey(email) {
	return `${AVATAR_IMAGE_STORAGE_KEY}:${String(email || '').toLowerCase()}`;
}

export function loadAvatarImage(email) {
	avatarState.owner = email || '';
	try {
		const stored = localStorage.getItem(storageKey(email));
		avatarState.image = isSafeAvatarDataUrl(stored) ? stored : '';
	} catch {
		avatarState.image = '';
	}
}

/** @returns {boolean} false, wenn der Browser-Speicher nicht verfügbar oder voll ist. */
export function saveAvatarImage(email, dataUrl) {
	if (!isSafeAvatarDataUrl(dataUrl)) return false;
	try {
		localStorage.setItem(storageKey(email), dataUrl);
		avatarState.owner = email || '';
		avatarState.image = dataUrl;
		return true;
	} catch {
		return false;
	}
}

export function clearAvatarImage(email) {
	try {
		localStorage.removeItem(storageKey(email));
	} catch {
		// Speicher nicht verfügbar: nur den lokalen Zustand zurücksetzen
	}
	avatarState.image = '';
}
