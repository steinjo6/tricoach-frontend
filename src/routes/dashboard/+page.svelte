<script>
	import MonthCalendar from '#lib/components/MonthCalendar.svelte';
	import RaceModal from '#lib/components/RaceModal.svelte';
	import SpontaneousGpxModal from '#lib/components/SpontaneousGpxModal.svelte';
	import StateNotice from '#lib/components/StateNotice.svelte';
	import WorkoutModal from '#lib/components/WorkoutModal.svelte';
	import { isDashboardEmpty } from '#lib/dashboard.js';
	import { NEW_RACE_ID } from '#lib/races.js';
	import { calculateRaceCountdown, getNextUpcomingRace, getWorkoutsForWeek } from '#lib/ui-helpers.js';
	import { sportMeta, workoutCaps, workoutStateLabel } from '#lib/workout-view.js';

	let { data, form } = $props();
	let kpis = $derived(data.kpis);
	let weeklyStats = $derived(data.weeklyStats ?? []);
	let races = $derived(data.races ?? []);
	let workouts = $derived(data.workouts ?? []);
	let error = $derived(data.error);
	let isCoach = $derived(data.isCoach);
	let isAthlete = $derived(data.isAthlete);
	let athletes = $derived(data.athletes ?? []);
	let view = $derived(data.view);
	let completedByWorkoutId = $derived(data.completedByWorkoutId ?? {});
	let monthRange = $derived(data.monthRange);

	let selectedMetric = $state('distance'); // 'distance' | 'duration' | 'workouts'
	let openWorkoutId = $state(null);
	let openWorkout = $derived(openWorkoutId ? workouts.find((item) => item.id === openWorkoutId) ?? null : null);
	let showSpontaneous = $state(false);
	let raceModal = $state(null); // null = geschlossen, sonst { raceId }
	let canUpload = $derived(isAthlete || isCoach);
	let showQuickStart = $derived(!error && isDashboardEmpty({ kpis, races, workouts }));

	let nextRace = $derived(getNextUpcomingRace(races));
	let nextRaceCountdown = $derived(nextRace ? calculateRaceCountdown(nextRace.raceDate) : null);
	let upcomingRaces = $derived(
		[...races]
			.filter((race) => race?.raceDate && race.raceDate >= new Date().toISOString().slice(0, 10) && race.id !== nextRace?.id)
			.sort((a, b) => a.raceDate.localeCompare(b.raceDate))
			.slice(0, 3)
	);
	let currentWeekDays = $derived(getWorkoutsForWeek(workouts, new Date(`${data.from}T12:00:00`)));
	let pageMessage = $derived(form?.success && form?.message ? form.message : '');

	function weekHref(offset) {
		return `/dashboard?weekOffset=${data.weekOffset + offset}`;
	}

	function monthHref(month) {
		return `/dashboard?view=month&month=${month}`;
	}

	function athleteName(workout) {
		if (!isCoach) return null;
		const athlete = athletes.find((item) => item.id === workout.athleteId);
		return workout.athleteName || athlete?.name || 'Athlet';
	}

	function capsFor(workout) {
		return workoutCaps({
			workout,
			completed: completedByWorkoutId[workout.id],
			email: data.user?.email ?? '',
			isCoach,
			isAthlete,
			scope: isCoach ? 'ATHLETES' : 'OWN'
		});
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

<svelte:head>
	<title>Dashboard | TriCoach</title>
</svelte:head>

<div class="py-3">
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
			{#if canUpload}
				<button type="button" class="btn btn-primary" onclick={() => (showSpontaneous = true)}>Spontane Einheit / GPX hochladen</button>
			{/if}
			<a href="/workouts?scope=OWN" class="btn btn-outline-secondary">Meine Einheiten</a>
			{#if isCoach}
				<a href="/workouts?scope=ATHLETES" class="btn btn-outline-primary">Athleten-Einheiten</a>
			{/if}
		</div>
	</div>

	{#if error}
		<StateNotice kind="error" message={error} actionHref={view === 'month' ? monthHref(monthRange.month) : weekHref(0)} actionLabel="Erneut laden" />
	{/if}

	{#if pageMessage}
		<div class="alert alert-success" role="status">{pageMessage}</div>
	{:else if form?.message && form?.success === false && !openWorkout}
		<div class="alert alert-danger" role="alert">{form.message}</div>
	{/if}

	{#if showQuickStart}
		<section class="alert alert-info" aria-label="Schnellstart" data-testid="quick-start">
			<div class="fw-semibold mb-1">Schnellstart – so legst du los</div>
			<ol class="mb-0 ps-3">
				<li><button type="button" class="btn btn-link p-0 align-baseline" onclick={() => (raceModal = { raceId: NEW_RACE_ID })}>Zielwettkampf anlegen</button></li>
				<li>Einheit planen (<a href="/workouts?scope=OWN">Einheiten</a>) oder die <a href="/chat">KI fragen</a></li>
				<li>GPX-Datei hochladen – das schliesst die Einheit ab</li>
			</ol>
		</section>
	{/if}

	<div class="card shadow-sm mb-4 border-primary">
		<div
			class="card-body p-3 p-md-4 race-card"
			role="button"
			tabindex="0"
			aria-label="Zielwettkampf verwalten: erstellen, bearbeiten oder löschen"
			onclick={() => (raceModal = { raceId: nextRace?.id ?? NEW_RACE_ID })}
			onkeydown={(event) => {
				if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
					event.preventDefault();
					raceModal = { raceId: nextRace?.id ?? NEW_RACE_ID };
				}
			}}
		>
			<div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
				<div class="d-flex align-items-center gap-3">
					<div class="fs-1 text-primary" aria-hidden="true">🏁</div>
					<div>
						<div class="text-uppercase small fw-bold text-muted">Nächster Zielwettkampf</div>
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
							<div class="small text-muted">Klicke hier, um deinen nächsten Hauptwettkampf anzulegen.</div>
						{/if}
					</div>
				</div>

				<div class="d-flex align-items-center gap-2">
					{#if nextRace && nextRaceCountdown}
						<span class="badge fs-6 px-3 py-2 {nextRaceCountdown.badgeClass}">{nextRaceCountdown.text}</span>
					{/if}
					<span class="btn btn-sm btn-outline-primary">{nextRace ? 'Wettkampf verwalten' : '+ Zielwettkampf'}</span>
				</div>
			</div>
			{#if upcomingRaces.length > 0}
				<ul class="list-inline small text-muted mb-0 mt-3 pt-2 border-top" aria-label="Weitere Wettkämpfe">
					{#each upcomingRaces as race}
						<li class="list-inline-item me-3">
							<button
								type="button"
								class="btn btn-link btn-sm p-0 text-muted text-decoration-none"
								onclick={(event) => {
									event.stopPropagation();
									raceModal = { raceId: race.id };
								}}>{race.raceDate} · {race.name}</button
							>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>

	<div class="card shadow-sm mb-4">
		<div class="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
			<div>
				<h2 class="h5 mb-1">{view === 'month' ? `Kalender ${monthRange.label}` : 'Geplante Einheiten der Woche'}</h2>
				<small class="text-muted">
					{view === 'month' ? 'Einheit anklicken: offene Einheiten öffnen direkt den GPX-Upload.' : `${data.from} bis ${data.to}`}
				</small>
			</div>
			<div class="d-flex flex-wrap align-items-center gap-2">
				<div class="btn-group btn-group-sm" role="group" aria-label="Kalenderansicht">
					<a href="/dashboard?view=week" class="btn {view === 'week' ? 'btn-primary' : 'btn-outline-primary'}" aria-current={view === 'week' ? 'page' : undefined}>Woche</a>
					<a href={monthHref(monthRange.current)} class="btn {view === 'month' ? 'btn-primary' : 'btn-outline-primary'}" aria-current={view === 'month' ? 'page' : undefined}>Monat</a>
				</div>
				{#if view === 'month'}
					<div class="btn-group btn-group-sm" aria-label="Monatsnavigation">
						<a href={monthHref(monthRange.prev)} class="btn btn-outline-secondary" aria-label="Vorheriger Monat">← Vorheriger Monat</a>
						<a href={monthHref(monthRange.current)} class="btn btn-outline-secondary">Heute</a>
						<a href={monthHref(monthRange.next)} class="btn btn-outline-secondary" aria-label="Nächster Monat">Nächster Monat →</a>
					</div>
					<a href="/dashboard?view=week" class="btn btn-sm btn-outline-secondary">Diese Woche</a>
				{:else}
					<div class="btn-group btn-group-sm" aria-label="Wochennavigation">
						<a href={weekHref(-1)} class="btn btn-outline-secondary" aria-label="Vorherige Woche">← Vorherige</a>
						<a href="/dashboard?view=week" class="btn btn-outline-secondary">Diese Woche</a>
						<a href={weekHref(1)} class="btn btn-outline-secondary" aria-label="Nächste Woche">Nächste →</a>
					</div>
					<a href={monthHref(monthRange.current)} class="btn btn-sm btn-outline-secondary">Heute im Monat</a>
				{/if}
			</div>
		</div>
		<div class="card-body p-2 p-md-3">
			{#if view === 'month'}
				<MonthCalendar {monthRange} {workouts} {completedByWorkoutId} {races} onselect={(id) => (openWorkoutId = id)} onselectrace={(id) => (raceModal = { raceId: id })} />
			{:else}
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
											{@const sport = sportMeta(wo.sportType)}
											{@const done = Boolean(completedByWorkoutId[wo.id]) || wo.workoutState === 'COMPLETED' || wo.workoutState === 'COMPLETED_WITH_GPX'}
											<button
												type="button"
												class="p-2 rounded border small text-start week-entry"
												style="border-left: 4px solid {sport.color} !important; background: {done ? sport.soft : '#fff'};"
												onclick={() => (openWorkoutId = wo.id)}
											>
												<div class="d-flex justify-content-between align-items-center gap-1 mb-1">
													<span class="badge py-0 px-1" style="background: {sport.color}; font-size: 0.65rem;">{sport.short}</span>
													<span class="text-muted" style="font-size: 0.7rem;">{wo.durationMinutes ?? '-'} min</span>
												</div>
												<div class="fw-semibold text-truncate" title={wo.title || sport.label}>{done ? '✓ ' : ''}{wo.title || sport.label}</div>
												{#if isCoach}
													<div class="text-muted" style="font-size: 0.7rem;">Athlet: {athleteName(wo)}</div>
												{/if}
												{#if wo.distanceKm}
													<div class="text-muted" style="font-size: 0.7rem;">{formatNumber(wo.distanceKm)} km</div>
												{/if}
												{#if wo.workoutState === 'GPX_REQUIRED'}
													<span class="badge text-bg-warning mt-1">{workoutStateLabel(wo.workoutState)}</span>
												{:else if wo.workoutState === 'COMPLETED_WITH_GPX'}
													<span class="badge text-bg-success mt-1">{workoutStateLabel(wo.workoutState)}</span>
												{/if}
											</button>
										{/each}
									{:else}
										<div class="text-muted text-center m-auto small py-2 fst-italic" style="font-size: 0.75rem;">Ruhetag</div>
									{/if}
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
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
					<div class="small text-muted mt-1">Absolviert / Erfasst</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Distanz (erreicht / geplant)</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDistanceKm)} km</div>
					<div class="small text-muted mt-1">Geplant: {formatNumber(kpis.totalPlannedDistanceKm)} km</div>
				</div>
			</div>
		</div>

		<div class="col-sm-6 col-lg-4 col-xl-2">
			<div class="card h-100 shadow-sm">
				<div class="card-body">
					<div class="text-muted small">Dauer (erreicht / geplant)</div>
					<div class="fs-3 fw-bold">{formatNumber(kpis.totalActualDurationMinutes, 0)} min</div>
					<div class="small text-muted mt-1">Geplant: {formatNumber(kpis.totalPlannedDurationMinutes, 0)} min</div>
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
					<div class="text-muted small">Ø RPE / Ø Schmerz</div>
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
				<button type="button" class="btn {selectedMetric === 'distance' ? 'btn-primary' : 'btn-outline-primary'}" onclick={() => (selectedMetric = 'distance')}>Distanz (km)</button>
				<button type="button" class="btn {selectedMetric === 'duration' ? 'btn-primary' : 'btn-outline-primary'}" onclick={() => (selectedMetric = 'duration')}>Dauer (min)</button>
				<button type="button" class="btn {selectedMetric === 'workouts' ? 'btn-primary' : 'btn-outline-primary'}" onclick={() => (selectedMetric = 'workouts')}>Workouts</button>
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
								<div class="text-muted text-nowrap mt-2 text-center" style="font-size: 0.75rem;">{formatWeekLabel(week.year, week.week)}</div>
								{#if week.year}
									<div class="text-muted text-nowrap text-center" style="font-size: 0.65rem; opacity: 0.7;">{week.year}</div>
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
							<th>Distanz erreicht</th>
							<th>Distanz geplant</th>
							<th>Dauer erreicht</th>
							<th>Höhenmeter</th>
						</tr>
					</thead>
					<tbody>
						{#if kpis.bySportType && kpis.bySportType.length > 0}
							{#each kpis.bySportType as row}
								{@const sport = sportMeta(row.sportType)}
								<tr>
									<td><span class="badge" style="background: {sport.color};">{sport.label}</span></td>
									<td>{row.workoutCount}</td>
									<td>{formatNumber(row.actualDistanceKm)} km</td>
									<td>{formatNumber(row.plannedDistanceKm)} km</td>
									<td>{formatNumber(row.actualDurationMinutes, 0)} min</td>
									<td>+{formatNumber(row.elevationGainMeters, 0)} m</td>
								</tr>
							{/each}
						{:else}
							<tr>
								<td colspan="6" class="text-muted text-center py-4">Noch keine Sportart-Daten für diese Auswahl vorhanden.</td>
							</tr>
						{/if}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>

{#if showSpontaneous}
	<SpontaneousGpxModal onclose={() => (showSpontaneous = false)} />
{/if}

{#if raceModal}
	<RaceModal {races} {athletes} {isCoach} initialRaceId={raceModal.raceId} onclose={() => (raceModal = null)} />
{/if}

{#if openWorkout}
	<WorkoutModal
		workout={openWorkout}
		completed={completedByWorkoutId[openWorkout.id] ?? null}
		comparison={data.comparisonByWorkoutId?.[openWorkout.id] ?? null}
		comparisonError={data.comparisonErrorsByWorkoutId?.[openWorkout.id] ?? ''}
		{races}
		athleteLabel={isCoach ? athleteName(openWorkout) : ''}
		caps={capsFor(openWorkout)}
		onclose={() => (openWorkoutId = null)}
	/>
{/if}

<style>
	.race-card {
		cursor: pointer;
	}
	.race-card:hover,
	.race-card:focus-visible {
		background: #f0f9ff;
		outline: none;
	}
	.week-entry {
		width: 100%;
		cursor: pointer;
	}
	.week-entry:hover,
	.week-entry:focus-visible {
		outline: 2px solid #0284c7;
	}
</style>
