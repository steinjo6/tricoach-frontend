<script>
	import { calculateRaceCountdown, getNextUpcomingRace, getWorkoutsForWeek } from '#lib/ui-helpers.js';

	let { data } = $props();
	let kpis = $derived(data.kpis);
	let weeklyStats = $derived(data.weeklyStats ?? []);
	let races = $derived(data.races ?? []);
	let workouts = $derived(data.workouts ?? []);
	let error = $derived(data.error);
	let isCoach = $derived(data.isCoach);
	let athletes = $derived(data.athletes ?? []);

	let selectedMetric = $state('distance'); // 'distance' | 'duration' | 'workouts'

	let nextRace = $derived(getNextUpcomingRace(races));
	let nextRaceCountdown = $derived(nextRace ? calculateRaceCountdown(nextRace.raceDate) : null);
	let currentWeekDays = $derived(getWorkoutsForWeek(workouts, new Date(`${data.from}T12:00:00`)));

	function weekHref(offset) {
		return `/dashboard?weekOffset=${data.weekOffset + offset}`;
	}

	function athleteName(workout) {
		if (!isCoach) return null;
		const athlete = athletes.find((item) => item.id === workout.athleteId);
		return workout.athleteName || athlete?.name || athlete?.email || workout.athleteEmail || workout.assignedTo || 'Athlet';
	}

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
			<h1 class="h2 mb-1">Trainings-Dashboard</h1>
			<p class="text-muted mb-0">
				{isCoach
					? 'Wochenplan für Athleten mit aktiver Coaching-Verbindung; Kennzahlen für dein eigenes Training.'
					: 'Auswertung deiner eigenen Einheiten und Trainingswerte.'}
			</p>
		</div>

		<div class="d-flex flex-wrap align-items-center gap-2">
			<a href="/workouts?scope=OWN" class="btn btn-outline-secondary">Meine Einheiten</a>
			{#if isCoach}
				<a href="/workouts?scope=ATHLETES" class="btn btn-outline-primary">Athleten-Einheiten</a>
			{/if}
		</div>
	</div>

	{#if error}
		<div class="alert alert-warning d-flex justify-content-between align-items-center gap-2" role="alert">
			{error}
			<a class="btn btn-sm btn-outline-warning" href={weekHref(0)}>Erneut laden</a>
		</div>
	{/if}

	<div class="card shadow-sm mb-4 border-primary">
		<div class="card-body p-3 p-md-4">
			<div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
				<div class="d-flex align-items-center gap-3">
					<div class="fs-1 text-primary">🏁</div>
					<div>
						<div class="text-uppercase small fw-bold text-muted tracking-wide">Nächster Zielwettkampf (Race)</div>
						{#if nextRace}
							<h2 class="h4 mb-0 fw-bold">{nextRace.name}</h2>
							<div class="text-muted small">
								Datum: <strong>{nextRace.raceDate}</strong>
								{#if nextRace.distanceType}
									· Distanz: <span class="badge bg-light text-dark border">{nextRace.distanceType}</span>
								{/if}
							</div>
						{:else}
							<h2 class="h5 mb-0 text-muted">Kein anstehender Zielwettkampf erfasst</h2>
							<div class="small text-muted">Plane deinen nächsten Hauptwettkampf unter Races.</div>
						{/if}
					</div>
				</div>

				<div class="d-flex align-items-center gap-2">
					{#if nextRace && nextRaceCountdown}
						<div class="text-end me-2">
							<span class="badge fs-6 px-3 py-2 {nextRaceCountdown.badgeClass}">
								{nextRaceCountdown.text}
							</span>
						</div>
					{/if}
					<a href="/races" class="btn btn-sm btn-outline-primary">Zu den Zielwettkämpfen</a>
				</div>
			</div>
		</div>
	</div>

	<div class="card shadow-sm mb-4">
		<div class="card-header bg-transparent d-flex justify-content-between align-items-center py-3">
			<div>
				<h2 class="h5 mb-1">Geplante Einheiten der Woche</h2>
				<small class="text-muted">{data.from} bis {data.to}</small>
			</div>
			<div class="btn-group btn-group-sm" aria-label="Wochennavigation">
				<a href={weekHref(-1)} class="btn btn-outline-secondary" aria-label="Vorherige Woche">← Vorherige</a>
				<a href={weekHref(1)} class="btn btn-outline-secondary" aria-label="Nächste Woche">Nächste →</a>
			</div>
		</div>
		<div class="card-body p-2 p-md-3">
			<div class="row g-2 g-md-3">
				{#each currentWeekDays as day}
					<div class="col-12 col-md">
						<div class="card h-100 {day.isToday ? 'border-primary shadow-sm' : 'border-light-subtle bg-light-subtle'}">
							<div class="card-header py-2 px-2 text-center {day.isToday ? 'bg-primary text-white fw-bold' : 'bg-transparent'}">
								<div class="small text-uppercase">{day.dayName}</div>
								<div class="fw-semibold" style="font-size: 0.85rem;">{day.formattedDate}</div>
							</div>
							<div class="card-body p-2 d-flex flex-column gap-1" style="min-height: 120px;">
								{#if day.workouts.length > 0}
									{#each day.workouts as wo}
										<div class="p-2 rounded bg-white border small shadow-2xs">
											<div class="d-flex justify-content-between align-items-center gap-1 mb-1">
												<span class="badge {wo.sportType === 'RUN' ? 'bg-info text-dark' : wo.sportType === 'BIKE' ? 'bg-success' : 'bg-primary'} py-0 px-1" style="font-size: 0.65rem;">
													{wo.sportType}
												</span>
												<span class="text-muted" style="font-size: 0.7rem;">{wo.durationMinutes ?? '-'} min</span>
											</div>
											<div class="fw-semibold text-truncate" title={wo.title || wo.sportType}>
												{wo.title || wo.sportType}
											</div>
											{#if isCoach}
												<div class="text-muted" style="font-size: 0.7rem;">Athlet: {athleteName(wo)}</div>
											{/if}
											{#if wo.distanceKm}
												<div class="text-muted" style="font-size: 0.7rem;">{formatNumber(wo.distanceKm)} km</div>
											{/if}
											{#if wo.workoutState === 'GPX_REQUIRED'}
												<span class="badge text-bg-warning mt-1">GPX ausstehend</span>
											{:else if wo.workoutState === 'COMPLETED_WITH_GPX'}
												<span class="badge text-bg-success mt-1">GPX abgeschlossen</span>
											{/if}
										</div>
									{/each}
								{:else}
									<div class="text-muted text-center m-auto small py-2 fst-italic" style="font-size: 0.75rem;">
										Ruhetag
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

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