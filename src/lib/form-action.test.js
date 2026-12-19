import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { actionUrl } from './form-action.js';

describe('actionUrl', () => {
	test('keeps view and filter parameters after the action name', () => {
		const params = new URLSearchParams('view=month&month=2026-06');
		assert.equal(actionUrl('deleteCompletedWorkout', params), '?/deleteCompletedWorkout&view=month&month=2026-06');
	});

	test('returns a plain action URL without parameters', () => {
		assert.equal(actionUrl('request', new URLSearchParams()), '?/request');
		assert.equal(actionUrl('request'), '?/request');
	});

	test('drops draft parameters and stale action markers', () => {
		const params = new URLSearchParams('scope=OWN&draftTitle=Lauf&draftSport=RUN&/old=');
		assert.equal(actionUrl('createMyWorkout', params, { drop: ['draft'] }), '?/createMyWorkout&scope=OWN');
	});
});
