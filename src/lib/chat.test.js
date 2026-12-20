import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	autoRetryDelayMs,
	buildDiagnostics,
	buildWorkoutPayload,
	createWorkoutFromDraft,
	extractDraft,
	isAutoRetryable,
	manualRetryDelayMs,
	requestChatReply,
	suggestChatActions,
	userFacingMessage
} from './chat.js';

describe('chat resilience helpers', () => {
	test('retries transient failures automatically but leaves service errors to the user', () => {
		for (const status of [0, 502]) assert.equal(isAutoRetryable(status), true);
		for (const status of [400, 401, 403, 408, 500, 503, 504]) assert.equal(isAutoRetryable(status), false);
		assert.ok(autoRetryDelayMs(2) > autoRetryDelayMs(1));
	});

	test('backs off manual retries but allows the first one immediately', () => {
		assert.equal(manualRetryDelayMs(1), 0);
		assert.ok(manualRetryDelayMs(2) > 0);
		assert.ok(manualRetryDelayMs(4) > manualRetryDelayMs(2));
		assert.equal(manualRetryDelayMs(99), manualRetryDelayMs(4));
	});

	test('builds technical details with status, timestamp and ProblemDetail text', () => {
		const diagnostics = buildDiagnostics(
			{ status: 503, title: 'AI Service Unavailable', detail: 'Der KI-Dienst ist momentan nicht verfügbar.', timestamp: '2026-06-17T10:00:00.000Z' },
			new Date('2030-01-01T00:00:00Z')
		);
		assert.deepEqual(diagnostics, {
			status: 503,
			title: 'AI Service Unavailable',
			detail: 'Der KI-Dienst ist momentan nicht verfügbar.',
			timestamp: '2026-06-17T10:00:00.000Z'
		});
		assert.equal(buildDiagnostics({ status: 0 }, new Date('2030-01-01T00:00:00Z')).timestamp, '2030-01-01T00:00:00.000Z');
	});

	test('gives clear user-facing messages for timeouts and offline errors', () => {
		assert.match(userFacingMessage(0), /Keine Verbindung/);
		assert.match(userFacingMessage(504), /Timeout/);
		assert.equal(userFacingMessage(503, 'Chat-Balance momentan nicht verfügbar.'), 'Chat-Balance momentan nicht verfügbar.');
	});
});

describe('requestChatReply', () => {
	const noSleep = async () => {};
	const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status });

	test('returns the reply on success', async () => {
		const result = await requestChatReply('Hallo', { fetchImpl: async () => jsonResponse({ reply: 'Hi' }), sleep: noSleep });
		assert.deepEqual(result, { ok: true, reply: 'Hi', attempts: 1 });
	});

	test('retries network errors with backoff and then succeeds', async () => {
		let calls = 0;
		const delays = [];
		const result = await requestChatReply('Hallo', {
			fetchImpl: async () => {
				calls += 1;
				if (calls < 3) throw new TypeError('fetch failed');
				return jsonResponse({ reply: 'Zurück!' });
			},
			sleep: async (ms) => delays.push(ms)
		});
		assert.equal(result.ok, true);
		assert.equal(result.attempts, 3);
		assert.equal(delays.length, 2);
		assert.ok(delays[1] > delays[0]);
	});

	test('gives up after the maximum retries with offline diagnostics', async () => {
		let calls = 0;
		const result = await requestChatReply('Hallo', {
			fetchImpl: async () => {
				calls += 1;
				throw new TypeError('fetch failed');
			},
			sleep: noSleep
		});
		assert.equal(calls, 3);
		assert.equal(result.ok, false);
		assert.equal(result.error.status, 0);
		assert.match(result.error.message, /Keine Verbindung/);
		assert.equal(result.error.title, 'Netzwerkfehler');
	});

	test('does not retry AI service errors and exposes ProblemDetail for diagnostics', async () => {
		let calls = 0;
		const result = await requestChatReply('Hallo', {
			fetchImpl: async () => {
				calls += 1;
				return jsonResponse({ message: 'Der KI-Dienst ist momentan nicht verfügbar.', title: 'AI Service Unavailable', detail: 'Der KI-Dienst ist momentan nicht verfügbar.', timestamp: '2026-06-17T10:00:00.000Z' }, 503);
			},
			sleep: noSleep
		});
		assert.equal(calls, 1);
		assert.equal(result.error.status, 503);
		assert.equal(result.error.message, 'Der KI-Dienst ist momentan nicht verfügbar.');
		assert.equal(result.error.title, 'AI Service Unavailable');
		assert.equal(result.error.timestamp, '2026-06-17T10:00:00.000Z');
	});

	test('reports a client-side timeout with a timeout hint and no automatic retry', async () => {
		let calls = 0;
		const result = await requestChatReply('Hallo', {
			timeoutMs: 5,
			fetchImpl: (_url, { signal }) => {
				calls += 1;
				return new Promise((_resolve, reject) => {
					signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
				});
			},
			sleep: noSleep
		});
		assert.equal(calls, 1);
		assert.equal(result.error.status, 408);
		assert.match(result.error.message, /Timeout/);
	});

	test('treats non-JSON error pages and replies without text as failures', async () => {
		const html = await requestChatReply('Hallo', { fetchImpl: async () => new Response('<html>Bad</html>', { status: 500 }), sleep: noSleep });
		assert.equal(html.error.status, 500);
		const empty = await requestChatReply('Hallo', { fetchImpl: async () => jsonResponse({}), sleep: noSleep });
		assert.equal(empty.ok, false);
		assert.match(empty.error.message, /unerwartete Antwort/);
	});
});

describe('chat action chips', () => {
	test('links to a proposal review when the reply mentions a proposal id', () => {
		const actions = suggestChatActions('Ich habe einen Vorschlag erstellt (Proposal-ID: 0123456789abcdef01234567).');
		assert.equal(actions[0].href, '/proposals?id=0123456789abcdef01234567');
	});

	test('offers to create the workout directly with the complete description', () => {
		const reply = '## Lockerer Dauerlauf\nLaufe 8,5 km in 50 Minuten im GA1-Bereich als Teil deines Trainingsplans.\n- 10 min Einlaufen\n- 30 min GA1\n- 10 min Auslaufen';
		const draft = extractDraft(reply);
		assert.equal(draft.sportType, 'RUN');
		assert.equal(draft.distanceKm, 8.5);
		assert.equal(draft.durationMinutes, 50);
		assert.equal(draft.title, 'Lockerer Dauerlauf');
		assert.equal(draft.description, reply);

		const actions = suggestChatActions(reply);
		const chip = actions.find((action) => action.id === 'create-workout');
		assert.equal(chip.label, 'Einheit direkt erstellen');
		assert.equal(chip.href, undefined);
		assert.equal(chip.draft.description, reply);
		assert.equal(actions.some((action) => action.id === 'open-draft' || /Entwurf in Einheiten öffnen/.test(action.label)), false);
	});
	test('offers direct creation for a titled workout prescription with distance and duration', () => {
		const reply = '### Intervalllauf\nLaufe 9 km in 55 Minuten. Einlaufen, Intervalle und Auslaufen.';
		const action = suggestChatActions(reply).find((item) => item.id === 'create-workout');
		assert.equal(action?.label, 'Einheit direkt erstellen');
		assert.equal(action?.draft.description, reply);
	});
	test('offers nothing for empty replies and a follow-up prompt for fatigue hints', () => {
		assert.deepEqual(suggestChatActions('  '), []);
		const chips = suggestChatActions('Bei starker Ermüdung empfehle ich eine Anpassung.');
		assert.equal(chips[0].id, 'ask-adaptation');
		assert.ok(chips[0].prompt);
	});

	test('keeps the full reply as description up to the length limit', () => {
		const long = `## Plan\n${'Lauf '.repeat(5000)}`;
		assert.equal(extractDraft(long).description.length, 10_000);
	});
});

describe('direct workout creation from a chat draft', () => {
	const draft = { title: 'Lockerer Lauf', sportType: 'RUN', durationMinutes: 50, distanceKm: 8.5, description: 'Komplette Antwort' };

	test('builds the payload with the full description and fills gaps transparently', () => {
		const full = buildWorkoutPayload(draft, '2026-06-19');
		assert.deepEqual(full.payload, {
			title: 'Lockerer Lauf',
			description: 'Komplette Antwort',
			sportType: 'RUN',
			durationMinutes: 50,
			distanceKm: 8.5,
			scheduledDate: '2026-06-19'
		});
		assert.deepEqual(full.assumed, []);

		const sparse = buildWorkoutPayload({ title: 'Plan', sportType: 'bike', durationMinutes: '', distanceKm: '' }, '2026-06-19');
		assert.equal(sparse.payload.durationMinutes, 60);
		assert.equal(sparse.payload.distanceKm, 0);
		assert.equal(sparse.payload.sportType, 'BIKE');
		assert.deepEqual(sparse.assumed, ['Dauer 60 min', 'Distanz 0 km']);
	});

	test('rejects drafts without title or valid sport before calling the backend', async () => {
		assert.match(buildWorkoutPayload({ title: ' ', sportType: 'RUN' }).error, /Titel/);
		assert.match(buildWorkoutPayload({ title: 'x', sportType: 'YOGA' }).error, /Sportart/);
		const result = await createWorkoutFromDraft({ title: '', sportType: 'RUN' }, { request: { fetchImpl: async () => assert.fail('no request expected') } });
		assert.equal(result.ok, false);
	});

	test('posts the draft to the create endpoint and returns the created workout', async () => {
		let sent;
		const result = await createWorkoutFromDraft(draft, {
			today: '2026-06-19',
			request: {
				fetchImpl: async (url, init) => {
					sent = { url, init };
					return Response.json({ id: 'w1', description: 'Komplette Antwort' }, { status: 201 });
				}
			}
		});
		assert.equal(sent.url, '/workouts/create');
		assert.equal(sent.init.method, 'POST');
		assert.equal(JSON.parse(sent.init.body).description, 'Komplette Antwort');
		assert.equal(result.ok, true);
		assert.equal(result.workout.id, 'w1');
	});

	test('reports server errors and expired sessions', async () => {
		const failing = await createWorkoutFromDraft(draft, {
			request: { fetchImpl: async () => Response.json({ message: 'Dauer ungültig' }, { status: 400 }) }
		});
		assert.deepEqual({ ok: failing.ok, message: failing.message, unauthorized: failing.unauthorized }, { ok: false, message: 'Dauer ungültig', unauthorized: false });

		const expired = await createWorkoutFromDraft(draft, {
			request: { fetchImpl: async () => Response.json({}, { status: 401 }) }
		});
		assert.equal(expired.unauthorized, true);
	});
});
