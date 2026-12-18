<script>
	let { data } = $props();
	let kpis = $derived(data.kpis);
	let onlyMine = $derived(data.onlyMine);
	let error = $derived(data.error);

	function formatNumber(value, decimals = 1) {
		if (value === null || value === undefined || Number.isNaN(Number(value))) {
			return '-';
		}
		return Number(value).toFixed(decimals);
	}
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

			<a href="/proposals" class="btn btn-outline-info">KI-Vorschläge</a>
			<a href="/workouts" class="btn btn-outline-secondary">Zu den Workouts</a>
		</div>
	</div>

	{#if error}
		<div class="alert alert-warning" role="alert">
			{error}
		</div>
	{/if}

	<div class="row g-3 mb-4">
		<div class="col-sm-6 col-xl-3">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Workouts abgeschlossen</div>
					<div class="fs-3 fw-bold">
						{kpis.completedWorkouts} <span class="fs-6 fw-normal text-muted">/ {kpis.totalWorkouts}</span>
					</div>
					<div class="small text-muted mt-1">Gesamtzahl erfasster Einheiten</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-xl-3">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Distanz (Ist / Geplant)</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDistanceKm)} km</div>
					<div class="small text-muted mt-1">
						Geplant: {formatNumber(kpis.totalPlannedDistanceKm)} km
					</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-xl-3">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Dauer &amp; Höhenmeter</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDurationMinutes, 0)} min</div>
					<div class="small text-muted mt-1">
						Geplant: {formatNumber(kpis.totalPlannedDurationMinutes, 0)} min · +{formatNumber(kpis.totalElevationGainMeters, 0)} m
					</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-xl-3">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Ø RPE / Ø Pain Level</div>
					<div class="fs-3 fw-bold">
						{formatNumber(kpis.averageRpe)} <span class="fs-6 fw-normal text-muted">/ {formatNumber(kpis.averagePainLevel)}</span>
					</div>
					<div class="small text-muted mt-1">Belastung (1–10) / Schmerz (0–10)</div>
				</div>
			</div>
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