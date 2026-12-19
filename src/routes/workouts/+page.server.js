import { fail } from '@sveltejs/kit';
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';
import { toIsoDate } from '#lib/calendar.js';
import { checkGpxXml, validateGpxFile } from '#lib/gpx.js';
import { buildIntensityTrend, buildLoadEntries, calculateLoadSeries } from '#lib/performance.js';
import { parseWorkoutDraft } from '#lib/workout-view.js';

const PERFORMANCE_DAYS = 42;
const PERFORMANCE_HISTORY_DAYS = 180;

async function loadPerformance({ fetch, headers, baseUrl, completedByWorkoutId, today = new Date() }) {
	const to = toIsoDate(today);
	const start = new Date(today);
	start.setDate(start.getDate() - PERFORMANCE_HISTORY_DAYS);
	const params = new URLSearchParams({ scope: 'OWN', from: toIsoDate(start), to, pageNumber: '1', pageSize: '100' });
	try {
		const response = await fetch(`${baseUrl}/api/workout?${params}`, { headers });
		if (!response.ok) return { available: false, error: await extractApiErrorMessage(response, 'Performance-Daten konnten nicht geladen werden') };
		const data = await response.json();
		const workouts = Array.isArray(data?.content) ? data.content : [];
		const entries = buildLoadEntries(workouts, completedByWorkoutId);
		const series = calculateLoadSeries(entries, { endDate: today, days: PERFORMANCE_DAYS });
		const last = series.at(-1) ?? null;
		return {
			available: true,
			error: null,
			entryCount: entries.length,
			series,
			current: last ? { ctl: last.ctl, atl: last.atl, tsb: last.tsb } : null,
			trend: buildIntensityTrend(entries)
		};
	} catch (error) {
		console.warn('[WORKOUTS] Performance request failed:', error?.message || 'Backend unavailable.');
		return { available: false, error: 'Performance-Daten sind momentan nicht verfügbar.' };
	}
}

export async function load({ url, fetch, cookies, locals }) {
	const token = cookies.get('jwt_token');
	const requestedScope = url.searchParams.get('scope')?.toUpperCase();
	const scope = locals.isCoach && requestedScope === 'ATHLETES' ? 'ATHLETES' : 'OWN';
	const currentPage = Math.max(1, parseInt(url.searchParams.get('pageNumber') || '1', 10) || 1);
	const pageSize = Math.max(1, parseInt(url.searchParams.get('pageSize') || '4', 10) || 4);
	const params = new URLSearchParams({
		pageSize: String(pageSize),
		pageNumber: String(currentPage),
		scope
	});
	const from = url.searchParams.get('from');
	const to = url.searchParams.get('to');
	const athleteId = url.searchParams.get('athleteId')?.trim();
	if (/^\d{4}-\d{2}-\d{2}$/.test(from || '') && /^\d{4}-\d{2}-\d{2}$/.test(to || '')) {
		params.set('from', from);
		params.set('to', to);
	}
	if (scope === 'ATHLETES' && athleteId) params.set('athleteId', athleteId);

	const baseUrl = getApiBaseUrl();
	const headers = { Authorization: `Bearer ${token}` };

	let workouts = [];
	let nrOfPages = 0;
	let races = [];
	let athletes = [];
	let completedByWorkoutId = {};
	let comparisonByWorkoutId = {};
	let comparisonErrorsByWorkoutId = {};
	let loadError = null;
	let performance = { available: false, error: null };

	try {
		const workoutReq = fetch(
			`${baseUrl}/api/workout?${params.toString()}`,
			{ headers }
		);
		const racesReq = fetch(`${baseUrl}/api/race?pageNumber=1&pageSize=100`, { headers });
		const completedReq = fetch(`${baseUrl}/api/completedworkout?pageNumber=1&pageSize=100`, {
			headers
		});
		const athletesReq = locals.isCoach
			? fetch(`${baseUrl}/api/athlete?pageNumber=1&pageSize=100`, { headers })
			: Promise.resolve(null);

		const [workoutRes, racesRes, completedRes, athletesRes] = await Promise.all([
			workoutReq,
			racesReq,
			completedReq,
			athletesReq
		]);

		if (workoutRes.ok) {
			const data = await workoutRes.json();
			workouts = Array.isArray(data?.content) ? data.content : [];
			nrOfPages = data.totalPages || 0;
		} else {
			loadError = await extractApiErrorMessage(workoutRes, 'Workouts konnten nicht geladen werden');
		}

		if (racesRes.ok) {
			const raceData = await racesRes.json();
			races = Array.isArray(raceData?.content) ? raceData.content : [];
		}

		if (completedRes.ok) {
			const completedData = await completedRes.json();
			const list = Array.isArray(completedData?.content) ? completedData.content : [];
			for (const item of list) {
				if (item?.workoutId) {
					completedByWorkoutId[item.workoutId] = item;
				}
			}
		}

		const comparisons = await Promise.all(
			workouts
				.filter((workout) => workout.workoutState === 'COMPLETED_WITH_GPX')
				.map(async (workout) => {
					try {
						const response = await fetch(
							`${baseUrl}/api/workout/${encodeURIComponent(workout.id)}/comparison`,
							{ headers }
						);
						if (response.ok) return [workout.id, await response.json(), null];
						return [
							workout.id,
							null,
							await extractApiErrorMessage(response, 'Soll-Ist-Vergleich konnte nicht geladen werden')
						];
					} catch (error) {
						console.warn('[WORKOUTS] Comparison request failed:', error?.message || 'Backend unavailable.');
						return [workout.id, null, 'Vergleich aktuell nicht verfügbar. Bitte erneut laden.'];
					}
				})
		);
		for (const [workoutId, comparison, comparisonError] of comparisons) {
			if (comparison) comparisonByWorkoutId[workoutId] = comparison;
			if (comparisonError) comparisonErrorsByWorkoutId[workoutId] = comparisonError;
		}

		if (athletesRes && athletesRes.ok) {
			const athleteData = await athletesRes.json();
			athletes = Array.isArray(athleteData?.content) ? athleteData.content : [];
		}

		performance = await loadPerformance({ fetch, headers, baseUrl, completedByWorkoutId });
	} catch (error) {
		console.error('[WORKOUTS] Page data request failed:', error?.message || 'Invalid backend response.');
		loadError = 'Backend nicht erreichbar.';
	}

	return {
		performance,
		draft: parseWorkoutDraft(url.searchParams),
		workouts,
		races,
		athletes,
		completedByWorkoutId,
		comparisonByWorkoutId,
		comparisonErrorsByWorkoutId,
		nrOfPages,
		currentPage,
		loadError,
		isCoach: Boolean(locals.isCoach),
		isAthlete: Boolean(locals.isAthlete),
		scope,
		athleteId: athleteId || ''
	};
}

export const actions = {
	uploadGpx: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'uploadGpx',
				success: false,
				message: 'Nicht autorisiert (401). Bitte erneut einloggen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const workoutId = formData.get('workoutId')?.toString().trim();
		const file = formData.get('file');
		const rpeRaw = formData.get('rpe')?.toString().trim();
		const painLevelRaw = formData.get('painLevel')?.toString().trim();
		const mentalScoreRaw = formData.get('mentalScore')?.toString().trim();
		const feedbackComment = formData.get('feedbackComment')?.toString().trim();

		if (!workoutId) {
			return fail(400, {
				action: 'uploadGpx',
				success: false,
				message: 'Workout-ID fehlt für den GPX-Upload.'
			});
		}

		const fileProblem = validateGpxFile(file);
		if (fileProblem) {
			return fail(fileProblem.includes('zu gross') ? 413 : 400, {
				action: 'uploadGpx',
				success: false,
				message: fileProblem
			});
		}

		let xmlProblem = null;
		try {
			xmlProblem = checkGpxXml(await file.text());
		} catch {
			xmlProblem = 'Die GPX-Datei konnte nicht gelesen werden.';
		}
		if (xmlProblem) {
			return fail(400, { action: 'uploadGpx', success: false, message: xmlProblem });
		}

		const backendFormData = new FormData();
		backendFormData.append('file', file, file.name || 'track.gpx');

		if (rpeRaw) {
			backendFormData.append('rpe', rpeRaw);
		}
		if (painLevelRaw) {
			backendFormData.append('painLevel', painLevelRaw);
		}
		if (mentalScoreRaw) {
			backendFormData.append('mentalScore', mentalScoreRaw);
		}
		if (feedbackComment) {
			backendFormData.append('feedbackComment', feedbackComment);
		}

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/workout/${encodeURIComponent(workoutId)}/gpx`,
				{
					method: 'POST',
					headers: { Authorization: `Bearer ${token}` },
					body: backendFormData
				}
			);

			if (response.ok) {
				// If mentalScore was provided, update completed workout record with mentalScore
				if (mentalScoreRaw && Number.isInteger(Number(mentalScoreRaw))) {
					try {
						// Look up the newly created completed workout for this workoutId
						const compRes = await fetch(`${getApiBaseUrl()}/api/completedworkout?pageNumber=1&pageSize=50`, {
							headers: { Authorization: `Bearer ${token}` }
						});
						if (compRes.ok) {
							const compData = await compRes.json();
							const matching = (compData.content || []).find((c) => c.workoutId === workoutId);
							if (matching?.id) {
								await fetch(`${getApiBaseUrl()}/api/completedworkout/${encodeURIComponent(matching.id)}`, {
									method: 'PUT',
									headers: {
										'Content-Type': 'application/json',
										Authorization: `Bearer ${token}`
									},
									body: JSON.stringify({ mentalScore: Number(mentalScoreRaw) })
								});
							}
						}
					} catch (e) {
						console.warn('[DEBUG] Optional mentalScore sync error after GPX upload:', e);
					}
				}

				return {
					action: 'uploadGpx',
					success: true,
					message: 'GPX-Datei analysiert und Einheit gespeichert.'
				};
			}

			return fail(response.status, {
				action: 'uploadGpx',
				success: false,
				message: await extractApiErrorMessage(response, 'GPX-Upload fehlgeschlagen')
			});
		} catch (error) {
			console.error('[DEBUG] GPX-Upload-Fehler:', error);
			return fail(500, {
				action: 'uploadGpx',
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	},

	createWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'createWorkout', success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isCoach) {
			return fail(403, {
				action: 'createWorkout',
				success: false,
				message: 'Nur Coaches dürfen Einheiten für verbundene Athleten planen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const athleteId = formData.get('athleteId')?.toString().trim() || '';
		const title = formData.get('title')?.toString().trim() || '';
		const description = formData.get('description')?.toString().trim() || '';
		const sportType = formData.get('sportType')?.toString() || '';
		const durationMinutes = parseFloat(formData.get('durationMinutes')?.toString() || '');
		const distanceKm = parseFloat(formData.get('distanceKm')?.toString() || '');
		const scheduledDate = formData.get('scheduledDate')?.toString().trim() || '';
		const raceId = formData.get('raceId')?.toString().trim() || null;

		if (
			!athleteId ||
			!title ||
			!sportType ||
			!scheduledDate ||
			Number.isNaN(durationMinutes) ||
			durationMinutes <= 0 ||
			Number.isNaN(distanceKm) ||
			distanceKm < 0
		) {
			return fail(400, {
				action: 'createWorkout',
				success: false,
				message:
					'Bitte Athlete, Titel, Sportart, Datum, gültige Dauer (> 0 Min.) und Distanz (>= 0 km) angeben.'
			});
		}

		const workoutPayload = {
			athleteId,
			title,
			description,
			sportType,
			durationMinutes,
			distanceKm,
			scheduledDate,
			raceId: raceId || null
		};

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/workout`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(workoutPayload)
			});

			if (response.ok) {
				return {
					action: 'createWorkout',
					success: true,
					message: 'Geplante Einheit für Athlet erstellt.'
				};
			}
			return fail(response.status, {
				action: 'createWorkout',
				success: false,
				message: await extractApiErrorMessage(response, 'Fehler beim Erstellen')
			});
		} catch (error) {
			return fail(500, { action: 'createWorkout', success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	createMyWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'createMyWorkout', success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isAthlete && !locals.isCoach) {
			return fail(403, {
				action: 'createMyWorkout',
				success: false,
				message: 'Keine Berechtigung zum Erstellen eigener Workouts.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const title = formData.get('title')?.toString().trim() || '';
		const description = formData.get('description')?.toString().trim() || '';
		const sportType = formData.get('sportType')?.toString() || '';
		const durationMinutes = parseFloat(formData.get('durationMinutes')?.toString() || '');
		const distanceKm = parseFloat(formData.get('distanceKm')?.toString() || '0');
		const scheduledDate = formData.get('scheduledDate')?.toString().trim() || '';
		const raceId = formData.get('raceId')?.toString().trim() || null;

		if (
			!title ||
			!sportType ||
			!scheduledDate ||
			Number.isNaN(durationMinutes) ||
			durationMinutes <= 0 ||
			Number.isNaN(distanceKm) ||
			distanceKm < 0
		) {
			return fail(400, {
				action: 'createMyWorkout',
				success: false,
				message: 'Bitte Titel, Sportart, Datum und eine gültige Dauer (> 0 Min.) angeben.'
			});
		}

		const workoutPayload = {
			title,
			description,
			sportType,
			durationMinutes,
			distanceKm,
			scheduledDate,
			raceId: raceId || null
		};

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/workout/me`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(workoutPayload)
			});

			if (response.ok) {
				return {
					action: 'createMyWorkout',
					success: true,
					message: 'Eigenes Workout erfolgreich erstellt.'
				};
			}
			return fail(response.status, {
				action: 'createMyWorkout',
				success: false,
				message: await extractApiErrorMessage(response, 'Eigenes Workout konnte nicht erstellt werden')
			});
		} catch (error) {
			return fail(500, { action: 'createMyWorkout', success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	updateWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'updateWorkout', success: false, message: 'Nicht eingeloggt.' });
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const workoutId = formData.get('workoutId')?.toString().trim() || '';
		const title = formData.get('title')?.toString().trim() || '';
		const description = formData.get('description')?.toString().trim() || '';
		const sportType = formData.get('sportType')?.toString() || '';
		const durationMinutes = parseFloat(formData.get('durationMinutes')?.toString() || '');
		const distanceKm = parseFloat(formData.get('distanceKm')?.toString() || '0');
		const scheduledDate = formData.get('scheduledDate')?.toString().trim() || '';
		const raceId = formData.get('raceId')?.toString().trim() || null;

		if (
			!workoutId ||
			!title ||
			!sportType ||
			!scheduledDate ||
			Number.isNaN(durationMinutes) ||
			durationMinutes <= 0 ||
			Number.isNaN(distanceKm) ||
			distanceKm < 0
		) {
			return fail(400, {
				action: 'updateWorkout',
				workoutId,
				success: false,
				message: 'Bitte Titel, Sportart, Datum und gültige Dauer/Distanz angeben.'
			});
		}

		const payload = {
			title,
			description,
			sportType,
			durationMinutes,
			distanceKm,
			scheduledDate,
			raceId: raceId || null
		};

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/workout/${encodeURIComponent(workoutId)}`,
				{
					method: 'PUT',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${token}`
					},
					body: JSON.stringify(payload)
				}
			);

			if (response.ok) {
				return {
					action: 'updateWorkout',
					workoutId,
					success: true,
					message: 'Geplante Einheit aktualisiert.'
				};
			}

			return fail(response.status, {
				action: 'updateWorkout',
				workoutId,
				success: false,
				message: await extractApiErrorMessage(response, 'Einheit konnte nicht aktualisiert werden')
			});
		} catch (error) {
			return fail(500, { action: 'updateWorkout', workoutId, success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	deleteWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'deleteWorkout', success: false, message: 'Nicht eingeloggt.' });
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const workoutId = formData.get('workoutId')?.toString().trim() || '';

		if (!workoutId) {
			return fail(400, { action: 'deleteWorkout', success: false, message: 'Workout-ID fehlt.' });
		}

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/workout/${encodeURIComponent(workoutId)}`,
				{
					method: 'DELETE',
					headers: { Authorization: `Bearer ${token}` }
				}
			);

			if (response.ok) {
				return {
					action: 'deleteWorkout',
					workoutId,
					success: true,
					message: 'Geplante Einheit gelöscht.'
				};
			}

			return fail(response.status, {
				action: 'deleteWorkout',
				workoutId,
				success: false,
				message: await extractApiErrorMessage(response, 'Einheit konnte nicht gelöscht werden')
			});
		} catch (error) {
			return fail(500, { action: 'deleteWorkout', workoutId, success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	assignToMe: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'assignToMe', success: false, message: 'Nicht eingeloggt.' });
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const workoutId = formData.get('workoutId')?.toString();

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/service/me/assignworkout`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({ workoutId })
			});

			if (!response.ok) {
				return fail(response.status, {
					action: 'assignToMe',
					success: false,
					message: await extractApiErrorMessage(response, 'Zuweisung fehlgeschlagen')
				});
			}
			return { action: 'assignToMe', success: true, message: 'Einheit zugewiesen.' };
		} catch (error) {
			return fail(500, { action: 'assignToMe', success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	completeMyWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { action: 'completeMyWorkout', success: false, message: 'Nicht eingeloggt.' });
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const workoutId = formData.get('workoutId')?.toString();
		const rpe = Number(formData.get('rpe'));
		const painLevel = Number(formData.get('painLevel'));
		const mentalScoreRaw = formData.get('mentalScore')?.toString().trim();
		const feedbackComment = formData.get('feedbackComment')?.toString().trim() || null;

		if (!workoutId || !Number.isInteger(rpe) || rpe < 1 || rpe > 10) {
			return fail(400, {
				action: 'completeMyWorkout',
				success: false,
				message: 'RPE ist ein Pflichtfeld und muss zwischen 1 und 10 liegen.'
			});
		}

		if (!Number.isInteger(painLevel) || painLevel < 0 || painLevel > 10) {
			return fail(400, {
				action: 'completeMyWorkout',
				success: false,
				message: 'Pain Level ist ein Pflichtfeld und muss zwischen 0 und 10 liegen.'
			});
		}

		if (mentalScoreRaw && (!Number.isInteger(Number(mentalScoreRaw)) || Number(mentalScoreRaw) < 1 || Number(mentalScoreRaw) > 5)) {
			return fail(400, {
				action: 'completeMyWorkout',
				success: false,
				message: 'Mental Score muss zwischen 1 und 5 liegen.'
			});
		}

		try {
			const response = await fetch(`${getApiBaseUrl()}/api/service/me/completeworkout`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({
					workoutId,
					rpe,
					painLevel,
					feedbackComment
				})
			});

			if (!response.ok) {
				return fail(response.status, {
					action: 'completeMyWorkout',
					success: false,
					message: await extractApiErrorMessage(response, 'Abschliessen fehlgeschlagen')
				});
			}

			// If mentalScore provided, persist it to completedworkout
			if (mentalScoreRaw && Number.isInteger(Number(mentalScoreRaw))) {
				try {
					const compRes = await fetch(`${getApiBaseUrl()}/api/completedworkout?pageNumber=1&pageSize=50`, {
						headers: { Authorization: `Bearer ${token}` }
					});
					if (compRes.ok) {
						const compData = await compRes.json();
						const matching = (compData.content || []).find((c) => c.workoutId === workoutId);
						if (matching?.id) {
							await fetch(`${getApiBaseUrl()}/api/completedworkout/${encodeURIComponent(matching.id)}`, {
								method: 'PUT',
								headers: {
									'Content-Type': 'application/json',
									Authorization: `Bearer ${token}`
								},
								body: JSON.stringify({ mentalScore: Number(mentalScoreRaw) })
							});
						}
					}
				} catch (e) {
					console.warn('[DEBUG] Optional mentalScore update error:', e);
				}
			}

			return {
				action: 'completeMyWorkout',
				success: true,
				message: 'Einheit abgeschlossen und Feedback gespeichert.'
			};
		} catch (error) {
			return fail(500, { action: 'completeMyWorkout', success: false, message: 'Backend nicht erreichbar.' });
		}
	},

	updateCompletedWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'updateCompletedWorkout',
				success: false,
				message: 'Nicht eingeloggt.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const completedId = formData.get('completedId')?.toString().trim() || '';
		const rpeRaw = formData.get('rpe')?.toString().trim() || '';
		const painRaw = formData.get('painLevel')?.toString().trim() || '';
		const mentalRaw = formData.get('mentalScore')?.toString().trim() || '';
		const feedbackComment = formData.get('feedbackComment')?.toString().trim() || '';
		const actualDurationRaw = formData.get('actualDurationMinutes')?.toString().trim() || '';
		const actualDistanceRaw = formData.get('actualDistanceKm')?.toString().trim() || '';
		const statusRaw = formData.get('status')?.toString().trim() || '';

		if (!completedId) {
			return fail(400, {
				action: 'updateCompletedWorkout',
				success: false,
				message: 'CompletedWorkout-ID fehlt.'
			});
		}

		const payload = {};
		if (rpeRaw !== '') payload.rpe = Number(rpeRaw);
		if (painRaw !== '') payload.painLevel = Number(painRaw);
		if (mentalRaw !== '') payload.mentalScore = Number(mentalRaw);
		if (feedbackComment !== '') payload.feedbackComment = feedbackComment;
		if (actualDurationRaw !== '') payload.actualDurationMinutes = Number(actualDurationRaw);
		if (actualDistanceRaw !== '') payload.actualDistanceKm = Number(actualDistanceRaw);
		if (locals.isCoach && statusRaw !== '') payload.status = statusRaw;

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/completedworkout/${encodeURIComponent(completedId)}`,
				{
					method: 'PUT',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${token}`
					},
					body: JSON.stringify(payload)
				}
			);

			if (response.ok) {
				return {
					action: 'updateCompletedWorkout',
					completedId,
					success: true,
					message: 'Durchgeführte Einheit aktualisiert.'
				};
			}

			return fail(response.status, {
				action: 'updateCompletedWorkout',
				completedId,
				success: false,
				message: await extractApiErrorMessage(
					response,
					'Durchgeführte Einheit konnte nicht aktualisiert werden'
				)
			});
		} catch (error) {
			return fail(500, {
				action: 'updateCompletedWorkout',
				completedId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	},

	deleteCompletedWorkout: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, {
				action: 'deleteCompletedWorkout',
				success: false,
				message: 'Nicht eingeloggt.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();
		const completedId = formData.get('completedId')?.toString().trim() || '';

		if (!completedId) {
			return fail(400, {
				action: 'deleteCompletedWorkout',
				success: false,
				message: 'CompletedWorkout-ID fehlt.'
			});
		}

		try {
			const response = await fetch(
				`${getApiBaseUrl()}/api/completedworkout/${encodeURIComponent(completedId)}`,
				{
					method: 'DELETE',
					headers: { Authorization: `Bearer ${token}` }
				}
			);

			if (response.ok) {
				return {
					action: 'deleteCompletedWorkout',
					completedId,
					success: true,
					message: 'Durchgeführte Einheit gelöscht (geplante Einheit ist wieder offen).'
				};
			}

			return fail(response.status, {
				action: 'deleteCompletedWorkout',
				completedId,
				success: false,
				message: await extractApiErrorMessage(
					response,
					'Durchgeführte Einheit konnte nicht gelöscht werden'
				)
			});
		} catch (error) {
			return fail(500, {
				action: 'deleteCompletedWorkout',
				completedId,
				success: false,
				message: 'Backend nicht erreichbar.'
			});
		}
	}
};