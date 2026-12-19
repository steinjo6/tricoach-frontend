import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getAllowedRoles } from './roles.js';

describe('getAllowedRoles', () => {
	test('normalizes and limits roles to coach and athlete', () => {
		assert.deepEqual(getAllowedRoles({ user_roles: ['coach', 'ADMIN', 'ATHLETE'] }), ['COACH', 'ATHLETE']);
		assert.deepEqual(getAllowedRoles({ role: 'admin' }), []);
	});

	test('supports backend role claim shapes and ignores invalid values', () => {
		assert.deepEqual(getAllowedRoles({ roles: 'athlete, coach, admin' }), ['ATHLETE', 'COACH']);
		assert.deepEqual(getAllowedRoles(null), []);
	});
});
