import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { AVATAR_EMOJIS, MAX_AVATAR_BYTES, isAllowedEmoji, isSafeAvatarDataUrl, validateAvatarFile } from './avatar.js';

describe('avatar helpers', () => {
	test('only allows emojis from the curated list', () => {
		assert.equal(isAllowedEmoji(AVATAR_EMOJIS[0]), true);
		assert.equal(isAllowedEmoji('<script>'), false);
		assert.equal(isAllowedEmoji(undefined), false);
	});

	test('validates profile image type and size', () => {
		assert.equal(validateAvatarFile({ type: 'image/png', size: 1000 }), null);
		assert.match(validateAvatarFile({ type: 'image/svg+xml', size: 1000 }), /PNG/);
		assert.match(validateAvatarFile({ type: 'image/jpeg', size: MAX_AVATAR_BYTES + 1 }), /zu gross/);
		assert.match(validateAvatarFile(null), /auswählen/);
	});

	test('accepts only base64 raster data URLs', () => {
		assert.equal(isSafeAvatarDataUrl('data:image/jpeg;base64,AAAA'), true);
		assert.equal(isSafeAvatarDataUrl('data:image/svg+xml;base64,AAAA'), false);
		assert.equal(isSafeAvatarDataUrl('javascript:alert(1)'), false);
	});
});
