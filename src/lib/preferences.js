export const DISPLAY_NAME_MAX_LENGTH = 60;

export const LANGUAGES = [
	{ value: '', label: 'Automatisch (Browser)' },
	{ value: 'de-CH', label: 'Deutsch (Schweiz)' },
	{ value: 'de', label: 'Deutsch' },
	{ value: 'en', label: 'English' },
	{ value: 'fr', label: 'Français' },
	{ value: 'it', label: 'Italiano' }
];

const LANGUAGE_PATTERN = /^[a-z]{2}(-[A-Z]{2})?$/;

/**
 * Prüft Anzeigename und Sprache vor dem Speichern (Regeln wie `UserPreferencesUpdateDTO` im Backend).
 * @returns {{ displayName: string, language: string } | { error: string }}
 */
export function validatePreferenceInput({ displayName = '', language = '' } = {}) {
	const name = String(displayName ?? '').trim().replace(/\s+/g, ' ');
	if (name.length > DISPLAY_NAME_MAX_LENGTH) {
		return { error: `Der Anzeigename darf höchstens ${DISPLAY_NAME_MAX_LENGTH} Zeichen lang sein.` };
	}
	const lang = String(language ?? '').trim();
	if (lang && !LANGUAGE_PATTERN.test(lang)) return { error: "Die Sprache muss z. B. 'de' oder 'de-CH' lauten." };
	return { displayName: name, language: lang };
}

/**
 * Das Backend ersetzt die einfachen Felder vollständig (fehlend = entfernen). Deshalb werden die nicht geänderten
 * Werte aus den bestehenden Einstellungen übernommen.
 */
export function mergePreferences(current, changes) {
	return {
		displayName: changes.displayName ?? current?.displayName ?? '',
		avatarEmoji: changes.avatarEmoji ?? current?.avatarEmoji ?? '',
		language: changes.language ?? current?.language ?? ''
	};
}
