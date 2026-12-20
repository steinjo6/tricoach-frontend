<script>
	import { describeForm, describeTrendStatus, toPolyline } from '#lib/performance.js';

	let { performance } = $props();

	const WIDTH = 640;
	const HEIGHT = 180;

	let series = $derived(performance?.series ?? []);
	let current = $derived(performance?.current ?? null);
	let hasData = $derived(Boolean(performance?.available) && (performance?.entryCount ?? 0) > 0);

	let bounds = $derived.by(() => {
		const values = series.flatMap((point) => [point.ctl, point.atl, point.tsb]);
		const min = Math.min(0, ...values);
		const max = Math.max(1, ...values);
		return { min, max };
	});
	let lines = $derived({
		ctl: toPolyline(series.map((p) => p.ctl), { width: WIDTH, height: HEIGHT, ...bounds }),
		atl: toPolyline(series.map((p) => p.atl), { width: WIDTH, height: HEIGHT, ...bounds }),
		tsb: toPolyline(series.map((p) => p.tsb), { width: WIDTH, height: HEIGHT, ...bounds })
	});
	let zeroY = $derived(
		HEIGHT - 6 - ((0 - bounds.min) / (bounds.max - bounds.min || 1)) * (HEIGHT - 12)
	);

	let trend = $derived(performance?.trend ?? { points: [], hasHeartRate: false, heartRatePoints: [] });
	let trendStatus = $derived(describeTrendStatus(trend));
	let hrLine = $derived.by(() => {
		const values = trend.heartRatePoints.map((p) => p.averageHeartRate);
		if (values.length === 0) return '';
		return toPolyline(values, { width: WIDTH, height: 90, min: Math.min(...values) - 5, max: Math.max(...values) + 5 });
	});

	function fmt(value) {
		return value == null || Number.isNaN(value) ? '–' : value.toFixed(1);
	}
</script>

<section class="card shadow-sm mb-4" aria-labelledby="performance-title">
	<div class="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2">
		<h2 id="performance-title" class="h5 mb-0">Performance Board</h2>
		<span class="small text-muted">Letzte 6 Wochen · Schätzung aus Dauer und Puls bzw. RPE</span>
	</div>
	<div class="card-body">
		{#if !performance?.available}
			<div class="alert alert-warning mb-0" role="status">{performance?.error || 'Performance-Daten sind momentan nicht verfügbar.'}</div>
		{:else if !hasData}
			<div class="text-center text-muted py-3">
				<p class="mb-1 fw-semibold text-body">Noch keine Daten für CTL, ATL und TSB</p>
				<p class="small mb-0">Sobald abgeschlossene Einheiten mit absolvierter Dauer und RPE oder GPX-Puls vorliegen, erscheint hier der Belastungsverlauf.</p>
			</div>
			<h3 class="h6 mt-3">Puls- / Intensitäts-Trend</h3>
			<div class="alert alert-info mb-0 py-2 small" role="note" data-testid="trend-empty">
				<strong>{trendStatus.message}</strong>
				<div class="mt-1">Bis dahin wird die Belastung aus RPE (Anstrengung 1–10) und Dauer geschätzt.</div>
			</div>
		{:else}
			<div class="row g-3 mb-3">
				<div class="col-4">
					<div class="small text-muted">CTL (Fitness)</div>
					<div class="fs-4 fw-bold" style="color: #0284c7;">{fmt(current?.ctl)}</div>
				</div>
				<div class="col-4">
					<div class="small text-muted">ATL (Ermüdung)</div>
					<div class="fs-4 fw-bold" style="color: #d97706;">{fmt(current?.atl)}</div>
				</div>
				<div class="col-4">
					<div class="small text-muted">TSB (Form)</div>
					<div class="fs-4 fw-bold" style="color: #16a34a;">{fmt(current?.tsb)}</div>
				</div>
			</div>
			<p class="small mb-2"><strong>Form:</strong> {describeForm(current?.tsb)} <span class="text-muted">(TSB = CTL − ATL)</span></p>

			<svg viewBox="0 0 {WIDTH} {HEIGHT}" class="w-100 performance-chart" role="img" aria-label="Verlauf von CTL, ATL und TSB über die letzten sechs Wochen">
				<line x1="6" x2={WIDTH - 6} y1={zeroY} y2={zeroY} stroke="#cbd5e1" stroke-dasharray="4 4" />
				<polyline points={lines.ctl} fill="none" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round" />
				<polyline points={lines.atl} fill="none" stroke="#d97706" stroke-width="2.5" stroke-linejoin="round" />
				<polyline points={lines.tsb} fill="none" stroke="#16a34a" stroke-width="2" stroke-dasharray="6 3" stroke-linejoin="round" />
			</svg>
			<div class="d-flex flex-wrap gap-3 small mb-3">
				<span><span class="legend-dot" style="background:#0284c7"></span> CTL (42 Tage)</span>
				<span><span class="legend-dot" style="background:#d97706"></span> ATL (7 Tage)</span>
				<span><span class="legend-dot" style="background:#16a34a"></span> TSB</span>
			</div>

			<h3 class="h6">Puls- / Intensitäts-Trend</h3>
			{#if trendStatus.state === 'ok'}
				<svg viewBox="0 0 {WIDTH} 90" class="w-100 performance-chart" role="img" aria-label="Durchschnittspuls der letzten Einheiten">
					<polyline points={hrLine} fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linejoin="round" />
				</svg>
				<div class="small text-muted">
					Ø Puls pro Einheit: {trend.heartRatePoints.map((p) => `${Math.round(p.averageHeartRate)} bpm`).join(' → ')}
				</div>
			{:else}
				<div class="alert alert-info mb-0 py-2 small" role="note" data-testid="trend-empty">
					<strong>{trendStatus.message}</strong>
					<div class="mt-1">Bis dahin wird die Belastung aus RPE (Anstrengung 1–10) und Dauer geschätzt.</div>
				</div>
			{/if}
		{/if}
	</div>
</section>

<style>
	.legend-dot {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		margin-right: 0.25rem;
	}
	.performance-chart {
		background: #f8fafc;
		border-radius: 0.5rem;
		max-height: 220px;
	}
</style>
