import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { appendMessage, createTextMessage, createWorkoutProposal, loadThread, saveThread, threadKey } from './messenger.js';

function memoryStorage(initial = {}) {
	const store = { ...initial };
	return {
		store,
		getItem: (key) => store[key] ?? null,
		setItem: (key, value) => {
			store[key] = value;
		}
	};
}

describe('coach-athlete messenger (local fallback)', () => {
	test('validates and persists text messages per thread', () => {
		assert.match(createTextMessage('   ', 'a@b.ch').error, /Nachricht/);
		assert.match(createTextMessage('x'.repeat(1001), 'a@b.ch').error, /1000/);

		const storage = memoryStorage();
		const key = threadKey('request-1');
		const { message } = createTextMessage(' Hallo Coach ', 'jamie@tricoach.ch', new Date('2026-06-17T10:00:00Z'));
		assert.equal(message.text, 'Hallo Coach');
		assert.equal(saveThread(storage, key, appendMessage([], message)), true);
		assert.equal(loadThread(storage, key)[0].sender, 'jamie@tricoach.ch');
		assert.deepEqual(loadThread(storage, threadKey('other')), []);
	});

	test('ignores corrupt or tampered stored data', () => {
		const storage = memoryStorage({ k: '{not json', j: JSON.stringify([{ id: 1 }, { id: 'ok', type: 'text' }, { id: 'bad', type: 'script' }]) });
		assert.deepEqual(loadThread(storage, 'k'), []);
		assert.deepEqual(loadThread(storage, 'j').map((item) => item.id), ['ok']);
	});

	test('reports a full or unavailable storage instead of throwing', () => {
		const storage = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
		assert.equal(saveThread(storage, 'k', []), false);
	});

	test('creates workout proposals only from complete drafts', () => {
		const valid = createWorkoutProposal(
			{ title: 'Schwellenintervalle', sportType: 'run', scheduledDate: '2026-06-20', durationMinutes: '60', distanceKm: '' },
			'coach@tricoach.ch'
		);
		assert.equal(valid.message.type, 'workout');
		assert.equal(valid.message.workout.sportType, 'RUN');
		assert.equal(valid.message.workout.distanceKm, 0);

		assert.match(createWorkoutProposal({ title: '', sportType: 'RUN' }, 'a').error, /Titel/);
		assert.match(createWorkoutProposal({ title: 'x', sportType: 'YOGA' }, 'a').error, /Sportart/);
		assert.match(createWorkoutProposal({ title: 'x', sportType: 'RUN', scheduledDate: 'morgen' }, 'a').error, /Datum/);
		assert.match(createWorkoutProposal({ title: 'x', sportType: 'RUN', scheduledDate: '2026-06-20', durationMinutes: 0 }, 'a').error, /Dauer/);
	});
});
