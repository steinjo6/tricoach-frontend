import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getDisplayName, getInitials, getRoleLabels, isDemoAccount, resolveNameParts } from './user.js';

describe('user helpers', () => {
	test('uses given and family name claims when present', () => {
		const parts = resolveNameParts({ given_name: 'Max', family_name: 'Muster', name: 'ignored@example.com' });
		assert.deepEqual(parts, { firstName: 'Max', lastName: 'Muster' });
		assert.equal(getInitials({ given_name: 'Max', family_name: 'Muster' }), 'MM');
	});

	test('splits a plain name claim but never treats an e-mail as a name', () => {
		assert.deepEqual(resolveNameParts({ name: 'Max Muster Junior' }), { firstName: 'Max', lastName: 'Muster Junior' });
		assert.deepEqual(resolveNameParts({ name: 'a@b.ch', email: 'a@b.ch' }), { firstName: '', lastName: '' });
		assert.equal(getDisplayName({ name: 'a@b.ch', email: 'a@b.ch' }), 'a@b.ch');
		assert.equal(getInitials({ email: 'zoe@b.ch' }), 'Z');
	});

	test('maps roles to German labels', () => {
		assert.deepEqual(getRoleLabels({ user_roles: ['COACH', 'ATHLETE'] }), ['Coach', 'Athlet']);
	});

	test('detects demo accounts without flagging regular users', () => {
		assert.equal(isDemoAccount({ email: 'demo.coach@tricoach.ch' }), true);
		assert.equal(isDemoAccount({ email: 'athlete@example.test' }), true);
		assert.equal(isDemoAccount({ demo: true, email: 'x@y.ch' }), true);
		assert.equal(isDemoAccount({ email: 'max@tricoach.ch' }), false);
		assert.equal(isDemoAccount({ email: 'democrat@tricoach.ch' }), false);
	});
});
