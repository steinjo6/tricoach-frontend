export const SPORTS = {
	SWIM: { label: 'Schwimmen', short: 'Swim', icon: '🏊', color: '#0284c7', soft: '#e0f2fe' },
	BIKE: { label: 'Rad', short: 'Bike', icon: '🚴', color: '#d97706', soft: '#fef3c7' },
	RUN: { label: 'Laufen', short: 'Run', icon: '🏃', color: '#16a34a', soft: '#dcfce7' }
};

const FALLBACK_SPORT = { label: 'Training', short: 'Training', icon: '🏅', color: '#6b7280', soft: '#f3f4f6' };

export function sportMeta(sportType) {
	return SPORTS[String(sportType || '').toUpperCase()] ?? FALLBACK_SPORT;
}

export function formatNum(value, decimals = 1) {
	if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return '-';
	return Number(value).toFixed(decimals);
}

export function formatDuration(minutes) {
	if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) return '-';
	const total = Math.round(Number(minutes));
	if (total < 60) return `${total} min`;
	return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')} min`;
}

/** Pace in min/km als `m:ss`. */
export function formatPace(minPerKm) {
	const value = Number(minPerKm);
	if (minPerKm === null || minPerKm === undefined || !Number.isFinite(value) || value <= 0) return '-';
	let minutes = Math.floor(value);
	let seconds = Math.round((value - minutes) * 60);
	if (seconds === 60) {
		minutes += 1;
		seconds = 0;
	}
	return `${minutes}:${String(seconds).padStart(2, '0')} min/km`;
}

export function workoutStateLabel(state) {
	switch (state) {
		case 'GPX_REQUIRED':
			return 'GPX ausstehend';
		case 'COMPLETED_WITH_GPX':
			return 'Mit GPX abgeschlossen';
		case 'COMPLETED':
			return 'Abgeschlossen';
		case 'ASSIGNED':
			return 'Zugewiesen';
		case 'PLANNED':
			return 'Geplant';
		default:
			return 'Status unbekannt';
	}
}

export function workoutStateClass(state) {
	if (state === 'COMPLETED' || state === 'COMPLETED_WITH_GPX') return 'bg-success';
	if (state === 'ASSIGNED') return 'bg-info text-dark';
	return 'bg-warning text-dark';
}

export function isCompletedState(state) {
	return state === 'COMPLETED' || state === 'COMPLETED_WITH_GPX';
}

export function completedStatusLabel(status) {
	switch (status) {
		case 'REVIEWED':
			return 'Geprüft';
		case 'FLAGGED':
			return 'Markiert';
		case 'FEEDBACK_GIVEN':
			return 'Feedback erhalten';
		default:
			return 'Erfasst';
	}
}

export function completedStatusClass(status) {
	if (status === 'REVIEWED') return 'bg-success';
	if (status === 'FLAGGED') return 'bg-danger';
	if (status === 'FEEDBACK_GIVEN') return 'bg-info text-dark';
	return 'bg-secondary';
}

/** Soll-Ist-Zeile mit Delta aus der Backend-Vergleichsantwort (unterstützt mehrere Feldvarianten). */
export function comparisonMetric(comparison, field, decimals, unit) {
	if (!comparison) return null;
	const title = field[0].toUpperCase() + field.slice(1);
	const planned = comparison.planned?.[field] ?? comparison[`planned${title}`];
	const actual = comparison.actual?.[field] ?? comparison[`actual${title}`];
	const deltaAliases = {
		distanceKm: ['distanceDeltaKm', 'deltaDistanceKm'],
		durationMinutes: ['durationDeltaMinutes', 'deltaDurationMinutes'],
		elevationGainMeters: ['elevationDeltaMeters', 'deltaElevationMeters']
	};
	const delta =
		comparison.deltas?.[field] ??
		comparison[`${field}Delta`] ??
		comparison[`${field}Delta${unit}`] ??
		deltaAliases[field]?.map((key) => comparison[key]).find((value) => value != null);
	if (planned == null && actual == null && delta == null) return null;
	const formattedDelta = delta == null ? '-' : `${Number(delta) > 0 ? '+' : ''}${formatNum(delta, decimals)} ${unit}`;
	return `Soll ${formatNum(planned, decimals)} / Ist ${formatNum(actual, decimals)} ${unit} · Δ ${formattedDelta}`;
}

/**
 * Lokales Soll/Ist-Delta, wenn kein Backend-Vergleich geladen wurde.
 * @returns {{ planned: number | null, actual: number | null, delta: number | null }}
 */
export function planVsActual(planned, actual) {
	const p = planned == null || planned === '' ? null : Number(planned);
	const a = actual == null || actual === '' ? null : Number(actual);
	return {
		planned: Number.isFinite(p) ? p : null,
		actual: Number.isFinite(a) ? a : null,
		delta: Number.isFinite(p) && Number.isFinite(a) ? a - p : null
	};
}

/** Sichere Vorbelegung eines Einheiten-Formulars aus URL-Parametern (z. B. KI-Chat oder Messenger). */
export function parseWorkoutDraft(searchParams) {
	const get = (key) => searchParams.get(key)?.trim() || '';
	const title = get('draftTitle').slice(0, 120);
	if (!title) return null;

	const sport = get('draftSport').toUpperCase();
	const date = get('draftDate');
	const duration = get('draftDuration') === '' ? NaN : Number(get('draftDuration'));
	const distance = get('draftDistance') === '' ? NaN : Number(get('draftDistance'));
	return {
		title,
		description: get('draftDescription').slice(0, 500),
		sportType: SPORTS[sport] ? sport : 'RUN',
		scheduledDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
		durationMinutes: Number.isFinite(duration) && duration > 0 && duration < 1000 ? Math.round(duration) : '',
		distanceKm: Number.isFinite(distance) && distance >= 0 && distance < 1000 ? distance : ''
	};
}

export function buildDraftQuery(draft, extra = {}) {
	const params = new URLSearchParams(extra);
	if (draft.title) params.set('draftTitle', draft.title);
	if (draft.description) params.set('draftDescription', draft.description);
	if (draft.sportType) params.set('draftSport', draft.sportType);
	if (draft.scheduledDate) params.set('draftDate', draft.scheduledDate);
	if (draft.durationMinutes) params.set('draftDuration', String(draft.durationMinutes));
	if (draft.distanceKm !== '' && draft.distanceKm != null) params.set('draftDistance', String(draft.distanceKm));
	return params.toString();
}

/**
 * Berechtigungen für eine Einheit in der aktuellen Ansicht (UI-Guard; das Backend prüft zusätzlich).
 * @param {{ workout: object, completed?: object | null, email?: string, isCoach?: boolean, isAthlete?: boolean, scope?: string }} input
 */
export function workoutCaps({ workout, completed = null, email = '', isCoach = false, isAthlete = false, scope = 'OWN' }) {
	const mine = Boolean(email) && workout?.assignedTo === email;
	const gpxDone = workout?.workoutState === 'COMPLETED_WITH_GPX';
	return {
		isCoach,
		canEdit: isCoach || mine || Boolean(workout?.createdByAthlete),
		canDelete: isCoach || Boolean(workout?.createdByAthlete),
		canAssign: workout?.workoutState === 'PLANNED' && scope === 'OWN',
		canComplete: workout?.workoutState === 'ASSIGNED' && mine,
		canUploadGpx: scope === 'OWN' && !gpxDone && (isAthlete || Boolean(workout?.createdByAthlete) || mine),
		canEditCompleted: Boolean(completed),
		canDeleteCompleted: Boolean(completed)
	};
}
