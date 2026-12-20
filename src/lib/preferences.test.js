import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DISPLAY_NAME_MAX_LENGTH, LANGUAGES, mergePreferences, validatePreferenceInput } from './preferences.js';

describe('profile preferences', () => {
	test('normalises the display name and validates the language like the backend', () => {
		assert.deepEqual(validatePreferenceInput({ displayName: '  Jamie   Coach ', language: 'de-CH' }), { displayName: 'Jamie Coach', language: 'de-CH' });
		assert.deepEqual(validatePreferenceInput({}), { displayName: '', language: '' });
		assert.match(validatePreferenceInput({ displayName: 'x'.repeat(DISPLAY_NAME_MAX_LENGTH + 1) }).error, /höchstens 60/);
		assert.match(validatePreferenceInput({ language: 'Deutsch' }).error, /Sprache/);
		assert.ok(LANGUAGES.every((option) => validatePreferenceInput({ language: option.value }).error === undefined));
	});

	test('keeps unchanged fields because the backend replaces them completely', () => {
		const current = { displayName: 'Alt', avatarEmoji: '🏃', language: 'de' };
		assert.deepEqual(mergePreferences(current, { displayName: 'Neu' }), { displayName: 'Neu', avatarEmoji: '🏃', language: 'de' });
		assert.deepEqual(mergePreferences(current, { avatarEmoji: '' }), { displayName: 'Alt', avatarEmoji: '', language: 'de' });
		assert.deepEqual(mergePreferences(null, {}), { displayName: '', avatarEmoji: '', language: '' });
	});
});