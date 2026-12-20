import { createServer } from 'node:http';

const state = {
	gpxUploaded: false,
	spontaneousWorkout: null,
	createdWorkouts: [],
	requestStatus: 'PENDING',
	requestsSent: 0,
	chatAttempts: 0,
	messages: [],
	preferences: { displayName: '', avatarEmoji: '', language: 'de' },
	logs: []
};

function respond(response, status, body) {
	const payload = body == null ? '' : JSON.stringify(body);
	response.writeHead(status, {
		'Content-Type': 'application/json; charset=utf-8',
		...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
	});
	response.end(payload);
}

async function readJson(request) {
	const chunks = [];
	for await (const chunk of request) chunks.push(chunk);
	if (chunks.length === 0) return {};
	return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = createServer(async (request, response) => {
	const url = new URL(request.url, 'http://127.0.0.1:4010');
	if (url.pathname === '/health') return respond(response, 200, { status: 'UP' });
	if (url.pathname === '/__reset' && request.method === 'POST') {
		state.gpxUploaded = false;
		state.spontaneousWorkout = null;
		state.createdWorkouts = [];
		state.requestStatus = 'PENDING';
		state.requestsSent = 0;
		state.chatAttempts = 0;
		state.messages = [];
		state.preferences = { displayName: '', avatarEmoji: '', language: 'de' };
		state.logs = [];
		return respond(response, 200, { status: 'reset' });
	}
	if (url.pathname === '/__logs') return respond(response, 200, state.logs);

	let status = 200;
	try {
		if (url.pathname === '/api/user/me') {
			return respond(response, 200, { role: 'ATHLETE' });
		}
		if (url.pathname === '/api/users/me/preferences' && request.method === 'GET') {
			return respond(response, 200, state.preferences);
		}
		if (url.pathname === '/api/users/me/preferences' && request.method === 'PUT') {
			state.preferences = await readJson(request);
			return respond(response, 200, state.preferences);
		}
		if (url.pathname === '/api/user/register' && request.method === 'POST') {
			await readJson(request);
			status = 201;
			return respond(response, status, { status: 'registered' });
		}
		if (url.pathname === '/api/workout/kpis') {
			return respond(response, 200, {
				totalWorkouts: 1,
				completedWorkouts: state.gpxUploaded ? 1 : 0,
				totalPlannedDistanceKm: 10,
				totalActualDistanceKm: state.gpxUploaded ? 10.4 : 0,
				totalPlannedDurationMinutes: 60,
				totalActualDurationMinutes: state.gpxUploaded ? 63 : 0,
				totalElevationGainMeters: state.gpxUploaded ? 115 : 0,
				bySportType: []
			});
		}
		if (url.pathname === '/api/workout/stats/weekly') return respond(response, 200, []);
		if (url.pathname === '/api/race') return respond(response, 200, { content: [], totalPages: 0 });
		if (url.pathname === '/api/athlete') {
			return respond(response, 200, {
				content: [{ id: 'athlete-1', name: 'Jamie Athlete', email: 'jamie@example.test' }],
				totalPages: 1
			});
		}
		if (url.pathname === '/api/workout' && request.method === 'GET') {
			const today = new Date().toISOString().slice(0, 10);
			const from = url.searchParams.get('from');
			const to = url.searchParams.get('to');
			// heute, falls im angefragten Zeitraum, sonst der erste Tag des Zeitraums
			const scheduledDate = from && to && (today < from || today > to) ? from : today;
			const workout = {
				id: 'own-workout',
				title: 'Geplanter Dauerlauf',
				sportType: 'RUN',
				distanceKm: 10,
				durationMinutes: 60,
				scheduledDate,
				athleteId: 'athlete-1',
				athleteName: 'Jamie Athlete',
				assignedTo: 'athlete@example.test',
				workoutState: state.gpxUploaded ? 'COMPLETED_WITH_GPX' : 'GPX_REQUIRED'
			};
			const history = {
				id: 'old-workout',
				title: 'Absolvierter Grundlagenlauf',
				sportType: 'RUN',
				distanceKm: 6,
				durationMinutes: 40,
				scheduledDate: '2020-01-01',
				athleteId: 'athlete-1',
				workoutState: 'COMPLETED'
			};
			return respond(response, 200, { content: [workout, history, ...state.createdWorkouts, ...(state.spontaneousWorkout ? [state.spontaneousWorkout.workout] : [])], totalPages: 1 });
		}
		if (url.pathname === '/api/workout/me' && request.method === 'POST') {
			const body = await readJson(request);
			const workout = { id: `created-${state.createdWorkouts.length + 1}`, ...body, workoutState: 'GPX_REQUIRED' };
			state.createdWorkouts.push(workout);
			status = 201;
			return respond(response, status, workout);
		}
		if (url.pathname === '/api/completedworkout/completed-1' && request.method === 'DELETE') {
			state.gpxUploaded = false;
			return respond(response, 200, 'DELETED');
		}
		if (url.pathname === '/api/proposal') return respond(response, 200, []);
		if (url.pathname === '/api/completedworkout') {
			const completed = state.spontaneousWorkout
				? [{
						id: state.spontaneousWorkout.completed.id,
						workoutId: state.spontaneousWorkout.workout.id,
						status: 'RECORDED',
						actualDistanceKm: 8.2,
						actualDurationMinutes: 48,
						elevationGainMeters: 80,
						averagePaceMinPerKm: 5.85,
						rpe: 6
					}]
				: [];
			return respond(response, 200, {
				content: state.gpxUploaded
					? [{
							id: 'completed-1',
							workoutId: 'own-workout',
							status: 'RECORDED',
							actualDistanceKm: 10.4,
							actualDurationMinutes: 63,
								elevationGainMeters: 115,
								averagePaceMinPerKm: 6.06,
								rpe: 6
						}, ...completed]
					: completed
			});
		}
		if (url.pathname === '/api/workout/own-workout/comparison') {
			return respond(response, 200, {
				planned: { distanceKm: 10, durationMinutes: 60, elevationGainMeters: 100 },
				actual: { distanceKm: 10.4, durationMinutes: 63, elevationGainMeters: 115 },
				deltas: { distanceKm: 0.4, durationMinutes: 3, elevationGainMeters: 15 },
				complianceStatus: 'COMPLIANT'
			});
		}
		if (url.pathname === '/api/workout/own-workout/gpx' && request.method === 'POST') {
			state.gpxUploaded = true;
			status = 201;
			return respond(response, status, { workoutState: 'COMPLETED_WITH_GPX' });
		}
		if (url.pathname === '/api/workout/me/gpx' && request.method === 'POST') {
			for await (const _chunk of request) { /* consume multipart request */ }
			const workout = {
				id: 'spontaneous-workout',
				title: 'Spontane GPX-Einheit',
				description: 'Automatisch aus GPX importierte spontane Einheit.',
				sportType: 'BIKE',
				distanceKm: 8.2,
				durationMinutes: 48,
				scheduledDate: new Date().toISOString().slice(0, 10),
				workoutState: 'COMPLETED_WITH_GPX'
			};
			state.spontaneousWorkout = { workout, completed: { id: 'spontaneous-completed' } };
			status = 201;
			return respond(response, status, { id: 'spontaneous-completed', workoutId: workout.id });
		}
		if (url.pathname === '/api/coaching/requests' && request.method === 'GET') {
			const requestedStatus = url.searchParams.get('status');
			const requests = state.requestStatus === 'WITHDRAWN' ||
				(requestedStatus && requestedStatus !== 'ALL' && requestedStatus !== state.requestStatus)
				? []
				: [{
						id: 'request-1',
						status: state.requestStatus,
						coachName: 'Casey Coach',
						coachEmail: 'casey@example.test',
						athleteName: 'Jamie Athlete',
						athleteEmail: 'jamie@example.test',
						createdAt: '2026-01-15T12:00:00Z'
					}];
			return respond(response, 200, requests);
		}
		if (url.pathname === '/api/coaching/requests' && request.method === 'POST') {
			const body = await readJson(request);
			const target = body.athleteEmail || body.coachEmail || '';
			if (target === 'taken@example.test') {
				status = 409;
				return respond(response, status, { title: 'Conflict', detail: 'Der Athlet wird bereits von dir betreut.' });
			}
			if (target === 'forbidden@example.test') {
				status = 403;
				return respond(response, status, { title: 'Forbidden', detail: 'Nur Coaches dürfen Coaching-Anfragen senden.' });
			}
			if (target === 'unknown@example.test') {
				status = 404;
				return respond(response, status, { title: 'Not Found', detail: 'Athlet nicht gefunden.' });
			}
			state.requestsSent += 1;
			state.requestStatus = 'PENDING';
			// zweite identische Anfrage: idempotent, keine neue Anfrage (wie das Backend)
			status = state.requestsSent > 1 ? 200 : 201;
			return respond(response, status, { id: 'request-1', status: state.requestStatus });
		}
		if (url.pathname === '/api/coaching/requests/request-1/accept' && request.method === 'PUT') {
			state.requestStatus = 'ACCEPTED';
			status = 204;
			return respond(response, status);
		}
		if (url.pathname === '/api/coaching/requests/request-1/decline' && request.method === 'PUT') {
			state.requestStatus = 'DECLINED';
			status = 204;
			return respond(response, status);
		}
		if (url.pathname === '/api/coaching/requests/request-1' && request.method === 'DELETE') {
			state.requestStatus = 'WITHDRAWN';
			status = 204;
			return respond(response, status);
		}
		if (url.pathname === '/api/coaching/requests/request-1/messages' && request.method === 'GET') {
			return respond(response, 200, { items: state.messages, hasMore: false, nextCursor: null });
		}
		if (url.pathname === '/api/coaching/requests/request-1/messages' && request.method === 'POST') {
			const body = await readJson(request);
			const message = {
				id: `message-${state.messages.length + 1}`,
				senderEmail: 'athlete@example.test',
				senderRole: 'ATHLETE',
				body: body.body,
				createdAt: new Date().toISOString()
			};
			state.messages.push(message);
			status = 201;
			return respond(response, status, message);
		}
		if (url.pathname === '/api/chat' && request.method === 'POST') {
			await readJson(request);
			state.chatAttempts += 1;
			if (state.chatAttempts === 1) {
				status = 503;
				return respond(response, status, { detail: 'Chat-Balance momentan nicht verfügbar.' });
			}
			return respond(response, 200, {
				reply: '### Intervalllauf\nLaufe 9 km in 55 Minuten. Einlaufen 15 Minuten, danach 4 × 5 Minuten an der Schwelle mit je 2 Minuten lockerem Trab. Schliesse mit 10 Minuten Auslaufen ab.'
			});
		}

		status = 404;
		return respond(response, status, { detail: `Mock-Endpoint nicht definiert: ${request.method} ${url.pathname}` });
	} finally {
		state.logs.push({ method: request.method, path: `${url.pathname}${url.search}`, status });
	}
});

server.listen(4010, '127.0.0.1');
