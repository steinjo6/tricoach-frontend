import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	MESSAGE_MAX_LENGTH,
	fetchMessages,
	formatWorkoutProposal,
	isMessengerUnavailable,
	mergeMessages,
	normalizeMessage,
	parseWorkoutProposal,
	sendMessage,
	validateMessageBody
} from './messenger.js';

const page = {
	items: [
		{ id: 'm2', senderEmail: 'coach@tricoach.ch', senderRole: 'COACH', body: 'Zweite', createdAt: '2026-06-17T10:05:00Z' },
		{ id: 'm1', senderEmail: 'jamie@tricoach.ch', senderRole: 'ATHLETE', body: 'Erste', createdAt: '2026-06-17T10:00:00Z' }
	],
	nextCursor: 'm1',
	hasMore: true
};

describe('coach-athlete messenger (real endpoint)', () => {
	test('validates message bodies against the backend limit', () => {
		assert.match(validateMessageBody('   ').error, /Nachricht/);
		assert.match(validateMessageBody('x'.repeat(MESSAGE_MAX_LENGTH + 1)).error, new RegExp(String(MESSAGE_MAX_LENGTH)));
		assert.equal(validateMessageBody('  Hallo Coach ').body, 'Hallo Coach');
	});

	test('loads messages through the proxy and shows the oldest first', async () => {
		let requested;
		const result = await fetchMessages('req 1', {
			fetchImpl: async (url) => {
				requested = url;
				return Response.json(page);
			}
		});
		assert.equal(requested, '/coaching/messages?requestId=req%201&limit=50');
		assert.equal(result.ok, true);
		assert.deepEqual(result.messages.map((message) => message.id), ['m1', 'm2']);
		assert.equal(result.messages[0].sender, 'jamie@tricoach.ch');
		assert.equal(result.hasMore, true);
		assert.equal(result.nextCursor, 'm1');
	});

	test('passes the cursor for older messages', async () => {
		let requested;
		await fetchMessages('r', { cursor: 'm1', fetchImpl: async (url) => ((requested = url), Response.json({ items: [] })) });
		assert.match(requested, /cursor=m1/);
	});

	test('marks a missing or unreachable endpoint as unavailable but not auth errors', async () => {
		for (const status of [404, 405, 501, 503, 504]) {
			const result = await fetchMessages('r', { fetchImpl: async () => Response.json({ message: 'weg' }, { status }) });
			assert.equal(result.ok, false);
			assert.equal(result.unavailable, true, `status ${status}`);
		}
		const forbidden = await fetchMessages('r', { fetchImpl: async () => Response.json({ message: 'Nicht beteiligt' }, { status: 403 }) });
		assert.equal(forbidden.unavailable, false);
		assert.equal(forbidden.message, 'Nicht beteiligt');

		const expired = await fetchMessages('r', { fetchImpl: async () => Response.json({}, { status: 401 }) });
		assert.equal(expired.unauthorized, true);

		const offline = await fetchMessages('r', { fetchImpl: async () => { throw new TypeError('offline'); } });
		assert.equal(offline.unavailable, true);
		assert.equal(isMessengerUnavailable(0), true);
	});

	test('sends a message with the request id and returns the stored message', async () => {
		let sent;
		const result = await sendMessage('req-1', 'Hallo', {
			fetchImpl: async (url, init) => {
				sent = { url, body: JSON.parse(init.body), method: init.method };
				return Response.json(page.items[1], { status: 201 });
			}
		});
		assert.deepEqual(sent, { url: '/coaching/messages', method: 'POST', body: { requestId: 'req-1', body: 'Hallo' } });
		assert.equal(result.ok, true);
		assert.equal(result.message.text, 'Erste');
	});

	test('merges polled messages without duplicates in chronological order', () => {
		const existing = [normalizeMessage(page.items[1])];
		const merged = mergeMessages(existing, [normalizeMessage(page.items[0]), normalizeMessage(page.items[1])]);
		assert.deepEqual(merged.map((message) => message.id), ['m1', 'm2']);
	});
});

describe('workout proposals as structured messages', () => {
	test('round-trips a proposal and rejects incomplete drafts', () => {
		const { body } = formatWorkoutProposal({ title: 'Schwellenintervalle', sportType: 'run', scheduledDate: '2026-06-20', durationMinutes: '60', distanceKm: '', note: 'Locker bleiben' });
		const draft = parseWorkoutProposal(body);
		assert.deepEqual(draft, {
			title: 'Schwellenintervalle',
			sportType: 'RUN',
			scheduledDate: '2026-06-20',
			durationMinutes: 60,
			distanceKm: 0,
			description: 'Locker bleiben'
		});
		assert.equal(parseWorkoutProposal('Hallo zusammen'), null);
		assert.equal(normalizeMessage({ id: 'x', body }).proposal.title, 'Schwellenintervalle');

		assert.match(formatWorkoutProposal({ title: '', sportType: 'RUN' }).error, /Titel/);
		assert.match(formatWorkoutProposal({ title: 'x', sportType: 'YOGA' }).error, /Sportart/);
		assert.match(formatWorkoutProposal({ title: 'x', sportType: 'RUN', scheduledDate: 'morgen' }).error, /Datum/);
		assert.match(formatWorkoutProposal({ title: 'x', sportType: 'RUN', scheduledDate: '2026-06-20', durationMinutes: 0 }).error, /Dauer/);
	});
});