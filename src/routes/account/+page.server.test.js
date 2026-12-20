import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { actions } from './+page.server.js';
import { AVATAR_EMOJI_COOKIE, AVATAR_EMOJIS } from '#lib/avatar.js';

function createCookies() {
	const store = {};
	return {
		store,
		get: (name) => (name === 'jwt_token' ? 'test-token' : store[name]?.value),
		set: (name, value, options) => {
			store[name] = { value, options };
		},
		delete: (name) => {
			delete store[name];
		}
	};
}

const formData = (entries) => ({ formData: async () => new Map(entries) });
const preferencesFetch = (preferences = {}) => async (_url, options = {}) =>
	options.method === 'PUT' ? Response.json(preferences) : Response.json(preferences);

describe('account avatar actions', () => {
	test('stores an allowed emoji as a long-lived preference cookie', async () => {
		const cookies = createCookies();
		const result = await actions.setEmoji({
			request: formData([['emoji', AVATAR_EMOJIS[3]]]),
			fetch: preferencesFetch({ displayName: 'Alex', avatarEmoji: '', language: 'de' }),
			cookies,
			locals: { isAuthenticated: true }
		});
		assert.equal(result.success, true);
		assert.equal(cookies.store[AVATAR_EMOJI_COOKIE].value, AVATAR_EMOJIS[3]);
		assert.equal(cookies.store[AVATAR_EMOJI_COOKIE].options.sameSite, 'lax');
		assert.ok(cookies.store[AVATAR_EMOJI_COOKIE].options.maxAge > 60 * 60 * 24 * 30);
	});

	test('rejects emojis outside the curated list and unauthenticated calls', async () => {
		const cookies = createCookies();
		const invalid = await actions.setEmoji({ request: formData([['emoji', '<img src=x>']]), cookies, locals: { isAuthenticated: true } });
		assert.equal(invalid.status, 400);
		assert.equal(AVATAR_EMOJI_COOKIE in cookies.store, false);

		const anonymous = await actions.setEmoji({ request: formData([['emoji', AVATAR_EMOJIS[0]]]), cookies, locals: { isAuthenticated: false } });
		assert.equal(anonymous.status, 401);
		assert.equal(AVATAR_EMOJI_COOKIE in cookies.store, false);
	});

	test('clears the avatar preference', async () => {
		const cookies = createCookies();
		cookies.set(AVATAR_EMOJI_COOKIE, AVATAR_EMOJIS[0], {});
		const result = await actions.clearAvatar({
			cookies,
			fetch: preferencesFetch({ displayName: '', avatarEmoji: AVATAR_EMOJIS[0], language: 'de' }),
			locals: { isAuthenticated: true }
		});
		assert.equal(result.success, true);
		assert.equal(AVATAR_EMOJI_COOKIE in cookies.store, false);
	});

	test('keeps the cookie unchanged when the backend cannot save avatar preferences', async () => {
		const cookies = createCookies();
		cookies.set(AVATAR_EMOJI_COOKIE, AVATAR_EMOJIS[0], {});
		const fetch = async () => new Response(JSON.stringify({ detail: 'Preferences unavailable.' }), { status: 503 });

		const setResult = await actions.setEmoji({
			request: formData([['emoji', AVATAR_EMOJIS[3]]]),
			fetch,
			cookies,
			locals: { isAuthenticated: true }
		});
		const clearResult = await actions.clearAvatar({
			fetch,
			cookies,
			locals: { isAuthenticated: true }
		});

		assert.equal(setResult.status, 503);
		assert.equal(clearResult.status, 503);
		assert.equal(cookies.store[AVATAR_EMOJI_COOKIE].value, AVATAR_EMOJIS[0]);
	});
});
