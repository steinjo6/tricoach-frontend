import { toIsoDate } from '#lib/calendar.js';

const DEFAULT_MAX_HEART_RATE = 190;
const CTL_DAYS = 42;
const ATL_DAYS = 7;

/**
 * Schätzt die Trainingsbelastung einer durchgeführten Einheit (TSS-ähnlich, 60 min bei Intensität 1.0 = 100).
 * Intensität: Durchschnittspuls aus GPX relativ zum Maximalpuls, sonst RPE/10.
 * @returns {{ load: number, source: 'HEART_RATE' | 'RPE' } | null}
 */
export function estimateLoad(completed, maxHeartRate = DEFAULT_MAX_HEART_RATE) {
	const minutes = Number(completed?.actualDurationMinutes);
	if (!Number.isFinite(minutes) || minutes <= 0) return null;

	const heartRate = Number(completed?.averageHeartRate);
	if (Number.isFinite(heartRate) && heartRate > 0 && maxHeartRate > 0) {
		const intensity = Math.min(1, heartRate / maxHeartRate);
		return { load: (minutes / 60) * intensity ** 2 * 100, source: 'HEART_RATE' };
	}
	const rpe = Number(completed?.rpe);
	if (Number.isFinite(rpe) && rpe >= 1) {
		const intensity = Math.min(1, rpe / 10);
		return { load: (minutes / 60) * intensity ** 2 * 100, source: 'RPE' };
	}
	return null;
}

/**
 * Verknüpft durchgeführte Einheiten mit dem Trainingsdatum der geplanten Einheit.
 * @returns {Array<{ date: string, load: number, source: string, averageHeartRate: number | null }>}
 */
export function buildLoadEntries(workouts, completedByWorkoutId) {
	const completedList = Object.values(completedByWorkoutId ?? {});
	const observedMax = Math.max(0, ...completedList.map((item) => Number(item?.maxHeartRate) || 0));
	const maxHeartRate = observedMax >= 120 ? observedMax : DEFAULT_MAX_HEART_RATE;

	const entries = [];
	for (const workout of workouts ?? []) {
		const completed = completedByWorkoutId?.[workout?.id];
		if (!completed || !workout?.scheduledDate) continue;
		const estimate = estimateLoad(completed, maxHeartRate);
		if (!estimate) continue;
		const heartRate = Number(completed.averageHeartRate);
		entries.push({
			date: workout.scheduledDate,
			load: estimate.load,
			source: estimate.source,
			averageHeartRate: Number.isFinite(heartRate) && heartRate > 0 ? heartRate : null
		});
	}
	return entries;
}

/**
 * Exponentiell gewichtete Tagesreihe für CTL (42 Tage), ATL (7 Tage) und TSB = CTL − ATL.
 * @param {Array<{ date: string, load: number }>} entries
 * @param {{ endDate?: Date, days?: number, warmupDays?: number }} [options]
 */
export function calculateLoadSeries(entries, { endDate = new Date(), days = 42, warmupDays = 90 } = {}) {
	const loadByDate = new Map();
	for (const entry of entries ?? []) {
		loadByDate.set(entry.date, (loadByDate.get(entry.date) ?? 0) + entry.load);
	}

	const end = new Date(endDate);
	end.setHours(12, 0, 0, 0);
	const cursor = new Date(end);
	cursor.setDate(end.getDate() - (days + warmupDays - 1));

	let ctl = 0;
	let atl = 0;
	const series = [];
	for (let i = 0; i < days + warmupDays; i++) {
		const date = toIsoDate(cursor);
		const load = loadByDate.get(date) ?? 0;
		ctl += (load - ctl) / CTL_DAYS;
		atl += (load - atl) / ATL_DAYS;
		if (i >= warmupDays) {
			series.push({ date, load, ctl, atl, tsb: ctl - atl });
		}
		cursor.setDate(cursor.getDate() + 1);
	}
	return series;
}

/** Puls-/Intensitäts-Trend pro Trainingstag; `hasHeartRate` steuert den ehrlichen Fallback in der UI. */
export function buildIntensityTrend(entries) {
	const points = [...(entries ?? [])]
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((entry) => ({ date: entry.date, averageHeartRate: entry.averageHeartRate, source: entry.source }));
	return {
		points,
		hasHeartRate: points.some((point) => point.averageHeartRate != null),
		heartRatePoints: points.filter((point) => point.averageHeartRate != null)
	};
}

/** SVG-Polyline-Koordinaten für eine Wertereihe in einem `width` × `height` grossen Feld. */
export function toPolyline(values, { width, height, min, max, padding = 6 }) {
	if (!values.length) return '';
	const range = max - min || 1;
	const step = values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;
	return values
		.map((value, index) => {
			const x = padding + index * step;
			const y = height - padding - ((value - min) / range) * (height - padding * 2);
			return `${x.toFixed(1)},${y.toFixed(1)}`;
		})
		.join(' ');
}

export function describeForm(tsb) {
	if (tsb == null || Number.isNaN(tsb)) return 'Keine Daten';
	if (tsb > 15) return 'Sehr frisch (evtl. zu wenig Belastung)';
	if (tsb > 5) return 'Frisch';
	if (tsb >= -10) return 'Ausgewogen';
	if (tsb >= -25) return 'Ermüdet (produktive Belastung)';
	return 'Stark ermüdet (Erholung einplanen)';
}

export const MIN_TREND_POINTS = 2;

/**
 * Zustand des Puls-/Intensitäts-Trends: Für eine Linie braucht es mindestens zwei Einheiten mit Pulsdaten.
 * @returns {{ state: 'ok' | 'insufficient', pulseCount: number, message: string }}
 */
export function describeTrendStatus(trend) {
	const pulseCount = trend?.heartRatePoints?.length ?? 0;
	if (pulseCount >= MIN_TREND_POINTS) return { state: 'ok', pulseCount, message: '' };
	const message =
		pulseCount === 0
			? 'Noch zu wenig Einheiten mit Pulsdaten – lade mindestens 2 GPX-Dateien mit Pulsdaten hoch, dann erscheint hier dein Puls-/Intensitäts-Trend.'
			: 'Erst 1 Einheit mit Pulsdaten – lade mindestens 2 GPX-Dateien mit Pulsdaten hoch, damit ein Trend sichtbar wird.';
	return { state: 'insufficient', pulseCount, message };
}
