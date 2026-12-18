<script>
	let { data } = $props();
	let kpis = $derived(data.kpis);
	let weeklyStats = $derived(data.weeklyStats ?? []);
	let onlyMine = $derived(data.onlyMine);
	let error = $derived(data.error);

	let selectedMetric = $state('distance'); // 'distance' | 'duration' | 'workouts'

	function formatNumber(value, decimals = 1) {
		if (value === null || value === undefined || Number.isNaN(Number(value))) {
			return '-';
		}
		return Number(value).toFixed(decimals);
	}

	function formatWeekLabel(year, week) {
		if (!year && !week) return '-';
		return `KW ${week ?? '?'}`;
	}

	function getMetricValue(week, metric) {
		if (!week) return 0;
		switch (metric) {
			case 'distance':
				return Number(week.actualDistanceKm ?? 0);
			case 'duration':
				return Number(week.actualDurationMinutes ?? 0);
			case 'workouts':
				return Number(week.completedWorkouts ?? week.workoutCount ?? 0);
			default:
				return 0;
		}
	}

	function getMetricUnit(metric) {
		switch (metric) {
			case 'distance':
				return 'km';
			case 'duration':
				return 'min';
			case 'workouts':
				return 'Einheiten';
			default:
				return '';
		}
	}

	let maxMetricValue = $derived.by(() => {
		if (!weeklyStats || weeklyStats.length === 0) return 1;
		const max = Math.max(...weeklyStats.map((w) => getMetricValue(w, selectedMetric)), 0);
		return max > 0 ? max : 1;
	});
</script>

<div class="container py-4">
	<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
		<div>
			<h1 class="h2 mb-1">Training Dashboard</h1>
			<p class="text-muted mb-0">
				{onlyMine
					? 'Auswertung deiner eigenen Workouts und Belastungswerte'
					: 'Gesamtübersicht aller Workouts im System'}
			</p>
		</div>

		<div class="d-flex flex-wrap align-items-center gap-2">
			<div class="btn-group" role="group" aria-label="KPI scope filter">
				<a
					href="/dashboard?onlyMine=false"
					class="btn {!onlyMine ? 'btn-primary' : 'btn-outline-primary'}"
				>
					Alle Workouts
				</a>
				<a
					href="/dashboard?onlyMine=true"
					class="btn {onlyMine ? 'btn-primary' : 'btn-outline-primary'}"
				>
					Nur meine
				</a>
			</div>

			<a href="/workouts" class="btn btn-outline-secondary">Zu den Workouts</a>
		</div>
	</div>

	{#if error}
		<div class="alert alert-warning" role="alert">
			{error}
		</div>
	{/if}

	<div class="row g-3 mb-4">
		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Workouts</div>
					<div class="fs-3 fw-bold">
						{kpis.completedWorkouts} <span class="fs-6 fw-normal text-muted">/ {kpis.totalWorkouts}</span>
					</div>
					<div class="small text-muted mt-1">Abgeschlossen / Erfasst</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Distanz (Ist)</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDistanceKm)} km</div>
					<div class="small text-muted mt-1">
						Geplant: {formatNumber(kpis.totalPlannedDistanceKm)} km
					</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Dauer (Ist)</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDurationMinutes, 0)} min</div>
					<div class="small text-muted mt-1">
						Geplant: {formatNumber(kpis.totalPlannedDurationMinutes, 0)} min
					</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Höhenmeter</div>
					<div class="fs-3 fw-bold">+{formatNumber(kpis.totalElevationGainMeters, 0)} m</div>
					<div class="small text-muted mt-1">Gesamter Anstieg</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Ø RPE / Ø Pain</div>
					<div class="fs-3 fw-bold">
						{formatNumber(kpis.averageRpe)} <span class="fs-6 fw-normal text-muted">/ {formatNumber(kpis.averagePainLevel)}</span>
					</div>
					<div class="small text-muted mt-1">Belastung (1–10) / Schmerz (0–10)</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Ø Mental Score</div>
					<div class="fs-3 fw-bold text-primary">
						{formatNumber(kpis.averageMentalScore)} <span class="fs-6 fw-normal text-muted">/ 5</span>
					</div>
					<div class="small text-muted mt-1">Mentale Verfassung (1–5)</div>
				</div>
			</div>
		</div>
	</div>

	<!-- Wochenverlauf (Weekly Stats) -->
	<div class="card shadow-sm mb-4">
		<div class="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2">
			<h2 class="h5 mb-0">Wochenverlauf</h2>
			<div class="btn-group btn-group-sm" role="group" aria-label="Metrik-Auswahl">
				<button
					type="button"
					class="btn {selectedMetric === 'distance' ? 'btn-primary' : 'btn-outline-primary'}"
					onclick={() => (selectedMetric = 'distance')}
				>
					Distanz (km)
				</button>
				<button
					type="button"
					class="btn {selectedMetric === 'duration' ? 'btn-primary' : 'btn-outline-primary'}"
					onclick={() => (selectedMetric = 'duration')}
				>
					Dauer (min)
				</button>
				<button
					type="button"
					class="btn {selectedMetric === 'workouts' ? 'btn-primary' : 'btn-outline-primary'}"
					onclick={() => (selectedMetric = 'workouts')}
				>
					Workouts
				</button>
			</div>
		</div>
		<div class="card-body">
			{#if weeklyStats.length === 0}
				<div class="text-center text-muted py-4">
					<p class="mb-0">Noch keine wöchentlichen Trainingsdaten für diesen Zeitraum vorhanden.</p>
				</div>
			{:else}
				<div class="weekly-chart-container py-2">
					<div class="d-flex align-items-end justify-content-between gap-2 overflow-x-auto pb-2" style="min-height: 220px;">
						{#each weeklyStats as week}
							{@const val = getMetricValue(week, selectedMetric)}
							{@const pct = Math.min(100, Math.max(4, Math.round((val / maxMetricValue) * 100)))}
							<div class="d-flex flex-column align-items-center flex-grow-1" style="min-width: 48px;">
								<div class="small fw-semibold text-primary mb-1 text-center" style="font-size: 0.75rem;">
									{selectedMetric === 'duration' ? formatNumber(val, 0) : formatNumber(val, 1)}
								</div>
								<div
									class="w-100 bg-light rounded-top d-flex align-items-end justify-content-center"
									style="height: 140px; background-color: rgba(var(--bs-light-rgb), 0.8);"
									title={`KW ${week.week ?? '?'}/${week.year ?? '?'}: ${formatNumber(val)} ${getMetricUnit(selectedMetric)} (${week.workoutCount ?? 0} Workouts)`}
								>
									<div
										class="bg-primary rounded-top transition-all"
										style="width: 70%; max-width: 38px; min-height: 4px; height: {val > 0 ? pct + '%' : '2px'}; background-color: {val > 0 ? 'var(--bs-primary)' : '#dee2e6'} !important; transition: height 0.3s ease;"
									></div>
								</div>
								<div class="text-muted text-nowrap mt-2 text-center" style="font-size: 0.75rem;">
									{formatWeekLabel(week.year, week.week)}
								</div>
								{#if week.year}
									<div class="text-muted text-nowrap text-center" style="font-size: 0.65rem; opacity: 0.7;">
										{week.year}
									</div>
								{/if}
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	</div>

	<div class="card shadow-sm">
		<div class="card-header bg-transparent">
			<h2 class="h5 mb-0">Aufschlüsselung nach Sportart</h2>
		</div>
		<div class="card-body p-0">
			<div class="table-responsive">
				<table class="table table-striped table-hover mb-0 align-middle">
					<thead>
						<tr>
							<th>Sportart</th>
							<th>Workouts</th>
							<th>Distanz Ist</th>
							<th>Distanz Geplant</th>
							<th>Dauer Ist</th>
							<th>Höhenmeter</th>
						</tr>
					</thead>
					<tbody>
						{#if kpis.bySportType && kpis.bySportType.length > 0}
							{#each kpis.bySportType as row}
								<tr>
									<td><span class="badge bg-secondary">{row.sportType}</span></td>
									<td>{row.workoutCount}</td>
									<td>{formatNumber(row.actualDistanceKm)} km</td>
									<td>{formatNumber(row.plannedDistanceKm)} km</td>
									<td>{formatNumber(row.actualDurationMinutes, 0)} min</td>
									<td>+{formatNumber(row.elevationGainMeters, 0)} m</td>
								</tr>
							{/each}
						{:else}
							<tr>
								<td colspan="6" class="text-muted text-center py-4">
									Noch keine Sportart-Daten für diese Auswahl vorhanden.
								</td>
							</tr>
						{/if}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>