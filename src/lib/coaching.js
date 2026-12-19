export const COACH_TO_ATHLETE = 'COACH_TO_ATHLETE';
export const ATHLETE_TO_COACH = 'ATHLETE_TO_COACH';
export const REQUEST_MESSAGE_MAX = 500;

const lower = (value) => String(value ?? '').trim().toLowerCase();

export const STATUS_LABELS = {
	PENDING: 'Offen',
	ACCEPTED: 'Angenommen',
	DECLINED: 'Abgelehnt',
	WITHDRAWN: 'Zurückgezogen'
};

export function statusLabel(status) {
	return STATUS_LABELS[String(status || 'PENDING').toUpperCase()] ?? 'Unbekannt';
}

export function statusBadgeClass(status) {
	const value = String(status || 'PENDING').toUpperCase();
	if (value === 'ACCEPTED') return 'text-bg-success';
	if (value === 'PENDING') return 'text-bg-warning';
	return 'text-bg-secondary';
}

/**
 * Ordnet eine Backend-Anfrage dem angemeldeten Nutzer zu. Das Backend liefert aktuell nur
 * Coach → Athlet; ein optionales Feld `initiatedBy` (COACH/ATHLETE) ermöglicht die Gegenrichtung.
 * @param {object} raw
 * @param {{ email?: string, isCoach?: boolean, isAthlete?: boolean }} me
 */
export function normalizeRequest(raw, me) {
	const myEmail = lower(me?.email);
	const initiator = /^ATHLETE/i.test(String(raw?.initiatedBy || raw?.initiator || raw?.direction || 'COACH'))
		? 'ATHLETE'
		: 'COACH';

	let iAmCoachParty;
	if (myEmail && lower(raw?.coachEmail) === myEmail) iAmCoachParty = true;
	else if (myEmail && lower(raw?.athleteEmail) === myEmail) iAmCoachParty = false;
	else iAmCoachParty = Boolean(me?.isCoach);

	const status = String(raw?.status || 'PENDING').toUpperCase();
	const isInitiator = (initiator === 'COACH') === iAmCoachParty;
	const partnerEmail = (iAmCoachParty ? raw?.athleteEmail : raw?.coachEmail) || '';
	const partnerName = (iAmCoachParty ? raw?.athleteName : raw?.coachName) || partnerEmail || (iAmCoachParty ? 'Athlet' : 'Coach');

	return {
		id: raw?.id,
		status,
		direction: initiator === 'COACH' ? COACH_TO_ATHLETE : ATHLETE_TO_COACH,
		isInitiator,
		iAmCoachParty,
		partnerName,
		partnerEmail,
		partnerAthleteId: raw?.athleteId || '',
		message: raw?.message || '',
		createdAt: raw?.createdAt || null,
		canAccept: !isInitiator && status === 'PENDING',
		canDecline: !isInitiator && status === 'PENDING',
		canWithdraw: isInitiator && status === 'PENDING',
		canEnd: status === 'ACCEPTED'
	};
}

export function splitRequests(list, me) {
	const normalized = (Array.isArray(list) ? list : []).map((raw) => normalizeRequest(raw, me));
	return {
		incoming: normalized.filter((item) => !item.isInitiator),
		sent: normalized.filter((item) => item.isInitiator)
	};
}

/** Coach sendet an Athlet-ID oder E-Mail; Athlet sendet an die E-Mail des Coaches. */
export function buildRequestPayload({ role, target, message }) {
	const value = String(target ?? '').trim();
	const note = String(message ?? '').trim();
	if (!value) {
		return { error: role === 'COACH' ? 'Bitte Athleten-E-Mail oder Athleten-ID angeben.' : 'Bitte die E-Mail-Adresse deines Coaches angeben.' };
	}
	if (note.length > REQUEST_MESSAGE_MAX) {
		return { error: `Die Nachricht darf höchstens ${REQUEST_MESSAGE_MAX} Zeichen lang sein.` };
	}
	const body = {};
	if (role === 'COACH') {
		if (value.includes('@')) body.athleteEmail = value.toLowerCase();
		else body.athleteId = value;
	} else {
		if (!value.includes('@')) return { error: 'Bitte die E-Mail-Adresse deines Coaches angeben.' };
		body.coachEmail = value.toLowerCase();
		body.direction = ATHLETE_TO_COACH;
	}
	if (note) body.message = note;
	return { body };
}

const FAILURE_HINTS = {
	400: 'Ungültige Eingabe – bitte Angaben prüfen.',
	401: 'Deine Sitzung ist abgelaufen – bitte erneut anmelden.',
	403: 'Keine Berechtigung: Rolle passt nicht zur Aktion oder du bist an dieser Anfrage nicht beteiligt.',
	404: 'Unbekannte oder ungültige ID bzw. E-Mail – bitte Eingabe prüfen.',
	409: 'Konflikt: Ihr seid bereits verknüpft oder die Anfrage wurde bereits beantwortet.',
	503: 'Backend momentan nicht erreichbar – bitte später erneut versuchen.'
};

export function failureHint(status) {
	return FAILURE_HINTS[status] ?? null;
}

/** Link, über den die Gegenseite das Zielfeld im Anfrageformular vorbelegt bekommt. */
export function buildInviteLink(origin, code) {
	return `${String(origin || '').replace(/\/+$/, '')}/coaching?invite=${encodeURIComponent(String(code || '').trim())}`;
}

export function sanitizeInvite(value) {
	return String(value ?? '').trim().slice(0, 120);
}

/**
 * Wochenübersicht für Text-Export und Druckansicht.
 * @param {{ workouts: object[], completedByWorkoutId: Record<string, object>, labelFor: (athleteId: string) => string, range: { from: string, to: string } }} input
 */
export function buildWeekSummary({ workouts = [], completedByWorkoutId = {}, labelFor = (id) => id, range }) {
	const rows = new Map();
	for (const workout of workouts) {
		const key = workout?.athleteId || 'own';
		if (!rows.has(key)) {
			rows.set(key, { athlete: labelFor(key), planned: 0, completed: 0, plannedKm: 0, actualKm: 0, actualMinutes: 0, rpeSum: 0, rpeCount: 0 });
		}
		const row = rows.get(key);
		const completed = completedByWorkoutId?.[workout.id];
		row.planned += 1;
		row.plannedKm += Number(workout.distanceKm) || 0;
		if (completed) {
			row.completed += 1;
			row.actualKm += Number(completed.actualDistanceKm) || 0;
			row.actualMinutes += Number(completed.actualDurationMinutes) || 0;
			if (Number.isFinite(Number(completed.rpe)) && completed.rpe != null) {
				row.rpeSum += Number(completed.rpe);
				row.rpeCount += 1;
			}
		}
	}
	const list = [...rows.values()].map(({ rpeSum, rpeCount, ...row }) => ({
		...row,
		averageRpe: rpeCount ? rpeSum / rpeCount : null
	}));
	return { from: range?.from, to: range?.to, rows: list };
}

export function summaryToText(summary) {
	const header = `TriCoach Wochen-Summary ${summary.from ?? ''} bis ${summary.to ?? ''}`.trim();
	if (!summary.rows.length) return `${header}\nKeine Einheiten in dieser Woche.`;
	const lines = summary.rows.map(
		(row) =>
			`- ${row.athlete}: ${row.completed}/${row.planned} Einheiten, ` +
			`${row.actualKm.toFixed(1)} von ${row.plannedKm.toFixed(1)} km, ${Math.round(row.actualMinutes)} min` +
			(row.averageRpe == null ? '' : `, Ø RPE ${row.averageRpe.toFixed(1)}`)
	);
	return [header, ...lines].join('\n');
}
