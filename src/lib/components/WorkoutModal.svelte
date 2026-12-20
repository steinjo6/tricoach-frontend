<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import { guardedEnhance } from '#lib/form-submit.js';
	import GpxUploadFields from '#lib/components/GpxUploadFields.svelte';
	import { renderMarkdown } from '#lib/ui-helpers.js';
	import {
		comparisonMetric,
		completedStatusClass,
		completedStatusLabel,
		formatDuration,
		formatNum,
		formatPace,
		modalTabs,
		resolveModalTab,
		sportMeta,
		workoutStateClass,
		workoutStateLabel
	} from '#lib/workout-view.js';

	/**
	 * Dialog für geplante und absolvierte Einheiten. Ist ein GPX-Upload möglich, öffnet er direkt mit dem
	 * Upload-Formular; Details, Bearbeiten und Feedback liegen in eigenen Reitern.
	 * Alle Formulare posten gegen die Actions der einbettenden Seite (`?/updateWorkout` usw.).
	 */
	let {
		workout,
		completed = null,
		comparison = null,
		comparisonError = '',
		races = [],
		athleteLabel = '',
		caps = {},
		initialTab = '',
		onclose
	} = $props();

	const COMPLETED_STATUS_ORDER = ['RECORDED', 'FEEDBACK_GIVEN', 'FLAGGED', 'REVIEWED'];

	let mode = $state('tabs'); // tabs | delete | deleteCompleted
	let requestedTab = $state(untrack(() => initialTab));
	let tabs = $derived(modalTabs({ caps, workout, completed }));
	let activeTab = $derived(resolveModalTab(tabs, requestedTab));
	let sport = $derived(sportMeta(workout.sportType));
	let plannedPace = $derived(
		Number(workout.distanceKm) > 0 && Number(workout.durationMinutes) > 0
			? Number(workout.durationMinutes) / Number(workout.distanceKm)
			: null
	);
	let selectableRaces = $derived(
		workout.athleteId ? races.filter((race) => !race.athleteId || race.athleteId === workout.athleteId) : races
	);
	let allowedStatuses = $derived.by(() => {
		const index = COMPLETED_STATUS_ORDER.indexOf(completed?.status || 'RECORDED');
		return index >= 0 ? COMPLETED_STATUS_ORDER.slice(index) : COMPLETED_STATUS_ORDER;
	});

	// Formularzustand (einmalig aus den Props vorbelegt)
	let editTitle = $state(untrack(() => workout.title || ''));
	let editDescription = $state(untrack(() => workout.description || ''));
	let editSportType = $state(untrack(() => workout.sportType || 'RUN'));
	let editDate = $state(untrack(() => workout.scheduledDate || ''));
	let editDuration = $state(untrack(() => workout.durationMinutes ?? 45));
	let editDistance = $state(untrack(() => workout.distanceKm ?? 0));
	let editRaceId = $state(untrack(() => workout.raceId || ''));

	let compRpe = $state(untrack(() => completed?.rpe ?? ''));
	let compPain = $state(untrack(() => completed?.painLevel ?? ''));
	let compMental = $state(untrack(() => completed?.mentalScore ?? ''));
	let compDuration = $state(untrack(() => completed?.actualDurationMinutes ?? ''));
	let compDistance = $state(untrack(() => completed?.actualDistanceKm ?? ''));
	let compStatus = $state(untrack(() => completed?.status || 'RECORDED'));
	let compComment = $state(untrack(() => completed?.feedbackComment || ''));

	let gpxReady = $state(false);

	let errors = $state({ edit: '', completed: '', gpx: '', remove: '', removeCompleted: '', assign: '' });

	function submitHandler(key, { keepOpen = false } = {}) {
		return guardedEnhance(
			async ({ result, update }) => {
				if (result.type === 'success') {
					await update({ reset: false });
					if (!keepOpen) onclose();
				} else if (result.type === 'failure') {
					errors[key] = result.data?.message || 'Aktion fehlgeschlagen. Bitte erneut versuchen.';
				} else if (result.type === 'redirect' || result.type === 'error') {
					await update();
				}
			},
			() => (errors[key] = '')
		);
	}

	function onKeydown(event) {
		if (event.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="modal d-block workout-modal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="workout-modal-title">
	<div class="modal-dialog modal-lg modal-dialog-scrollable">
		<div class="modal-content">
			<div class="modal-header" style="border-top: 5px solid {sport.color};">
				<div class="min-w-0">
					<h2 class="modal-title h5 mb-1" id="workout-modal-title">
						<span aria-hidden="true">{sport.icon}</span>
						{workout.title || sport.label}
					</h2>
					<div class="d-flex flex-wrap gap-2 align-items-center small text-muted">
						<span>{sport.label}</span>
						<span>·</span>
						<span>{workout.scheduledDate || 'ohne Datum'}</span>
						{#if athleteLabel}<span>·</span><span>{athleteLabel}</span>{/if}
						<span class="badge {workoutStateClass(workout.workoutState)}">{workoutStateLabel(workout.workoutState)}</span>
						{#if completed}
							<span class="badge {completedStatusClass(completed.status)}">{completedStatusLabel(completed.status)}</span>
						{/if}
					</div>
				</div>
				<button type="button" class="btn-close" aria-label="Schliessen" onclick={onclose}></button>
			</div>

			{#if mode === 'tabs' && tabs.length > 1}
				<ul class="nav nav-tabs px-3 pt-2" role="tablist" aria-label="Bereiche der Einheit">
					{#each tabs as tab (tab.id)}
						<li class="nav-item" role="presentation">
							<button
								type="button"
								role="tab"
								class="nav-link"
								class:active={activeTab === tab.id}
								aria-selected={activeTab === tab.id}
								onclick={() => (requestedTab = tab.id)}>{tab.label}</button
							>
						</li>
					{/each}
				</ul>
			{/if}

			<div class="modal-body">
				{#if mode === 'delete'}
					<form method="POST" action={actionUrl('deleteWorkout', page.url.searchParams)} use:enhance={submitHandler('remove')}>
						<input type="hidden" name="workoutId" value={workout.id} />
						{#if errors.remove}<div class="alert alert-danger py-2" role="alert">{errors.remove}</div>{/if}
						<p class="mb-1">Soll die geplante Einheit <strong>{workout.title || sport.label}</strong> wirklich gelöscht werden?</p>
						<p class="text-muted small">Eine zugehörige absolvierte Einheit wird dabei ebenfalls entfernt.</p>
						<div class="d-flex gap-2">
							<button type="button" class="btn btn-secondary" onclick={() => (mode = 'tabs')}>Abbrechen</button>
							<button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Endgültig löschen</button>
						</div>
					</form>
				{:else if mode === 'deleteCompleted' && completed}
					<form method="POST" action={actionUrl('deleteCompletedWorkout', page.url.searchParams)} use:enhance={submitHandler('removeCompleted')}>
						<input type="hidden" name="completedId" value={completed.id} />
						{#if errors.removeCompleted}<div class="alert alert-danger py-2" role="alert">{errors.removeCompleted}</div>{/if}
						<p class="mb-1">Soll die absolvierte Einheit (erreichte Werte, Feedback und GPX) von <strong>{workout.title || sport.label}</strong> wirklich gelöscht werden?</p>
						<p class="text-muted small">Die geplante Einheit bleibt erhalten und wird wieder auf offen gesetzt.</p>
						<div class="d-flex gap-2">
							<button type="button" class="btn btn-secondary" onclick={() => (mode = 'tabs')}>Abbrechen</button>
							<button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Absolviert-Daten löschen</button>
						</div>
					</form>
				{:else if activeTab === 'gpx'}
					<form method="POST" action={actionUrl('uploadGpx', page.url.searchParams)} enctype="multipart/form-data" use:enhance={submitHandler('gpx')} aria-label="GPX hochladen">
						<input type="hidden" name="workoutId" value={workout.id} />
						{#if errors.gpx}<div class="alert alert-danger py-2" role="alert">{errors.gpx}</div>{/if}
						<p class="text-muted small mb-3">
							Eine Einheit gilt erst als abgeschlossen, wenn eine GPX-Datei hochgeladen und ausgewertet wurde.
						</p>
						<GpxUploadFields idPrefix="workoutGpx" bind:ready={gpxReady} />
						<button type="submit" class="btn btn-primary mt-3" disabled={!gpxReady} data-loading-text="Wird analysiert...">GPX analysieren &amp; speichern</button>
					</form>
				{:else if activeTab === 'edit' && caps.canEdit}
					<section aria-label="Geplante Einheit bearbeiten">
						<form method="POST" action={actionUrl('updateWorkout', page.url.searchParams)} use:enhance={submitHandler('edit')}>
							<input type="hidden" name="workoutId" value={workout.id} />
							{#if errors.edit}<div class="alert alert-danger py-2" role="alert">{errors.edit}</div>{/if}
							<div class="row g-2">
								<div class="col-md-8">
									<label for="mTitle" class="form-label">Titel</label>
									<input id="mTitle" name="title" class="form-control" bind:value={editTitle} required />
								</div>
								<div class="col-md-4">
									<label for="mSport" class="form-label">Sportart</label>
									<select id="mSport" name="sportType" class="form-select" bind:value={editSportType} required>
										<option value="SWIM">Schwimmen</option>
										<option value="BIKE">Rad</option>
										<option value="RUN">Laufen</option>
									</select>
								</div>
								<div class="col-12">
									<label for="mDesc" class="form-label">Beschreibung</label>
									<textarea id="mDesc" name="description" rows="4" class="form-control" bind:value={editDescription}></textarea>
								</div>
								<div class="col-sm-4">
									<label for="mDate" class="form-label">Datum</label>
									<input id="mDate" name="scheduledDate" type="date" class="form-control" bind:value={editDate} required />
								</div>
								<div class="col-sm-4">
									<label for="mDuration" class="form-label">Geplante Dauer (min)</label>
									<input id="mDuration" name="durationMinutes" type="number" min="1" step="1" class="form-control" bind:value={editDuration} required />
								</div>
								<div class="col-sm-4">
									<label for="mDistance" class="form-label">Geplante Distanz (km)</label>
									<input id="mDistance" name="distanceKm" type="number" min="0" step="0.1" class="form-control" bind:value={editDistance} required />
								</div>
								<div class="col-12">
									<label for="mRace" class="form-label">Zielwettkampf (optional)</label>
									<select id="mRace" name="raceId" class="form-select" bind:value={editRaceId}>
										<option value="">Kein Zielwettkampf</option>
										{#each selectableRaces as race}
											<option value={race.id}>{race.name} ({race.raceDate})</option>
										{/each}
									</select>
								</div>
							</div>
							<button type="submit" class="btn btn-primary mt-3" data-loading-text="Wird gespeichert...">Änderungen speichern</button>
						</form>
					</section>
				{:else if activeTab === 'feedback' && completed && caps.canEditCompleted}
					<section aria-label="Absolvierte Werte und Feedback">
						<form method="POST" action={actionUrl('updateCompletedWorkout', page.url.searchParams)} use:enhance={submitHandler('completed')}>
							<input type="hidden" name="completedId" value={completed.id} />
							{#if errors.completed}<div class="alert alert-danger py-2" role="alert">{errors.completed}</div>{/if}
							<div class="row g-2">
								<div class="col-sm-4">
									<label for="cDuration" class="form-label">Absolvierte Dauer (min)</label>
									<input id="cDuration" name="actualDurationMinutes" type="number" min="0" step="0.1" class="form-control" bind:value={compDuration} />
								</div>
								<div class="col-sm-4">
									<label for="cDistance" class="form-label">Absolvierte Distanz (km)</label>
									<input id="cDistance" name="actualDistanceKm" type="number" min="0" step="0.1" class="form-control" bind:value={compDistance} />
								</div>
								<div class="col-sm-4">
									<label for="cRpe" class="form-label">RPE (1–10)</label>
									<input id="cRpe" name="rpe" type="number" min="1" max="10" step="1" class="form-control" bind:value={compRpe} />
								</div>
								<div class="col-sm-4">
									<label for="cPain" class="form-label">Schmerz (0–10)</label>
									<input id="cPain" name="painLevel" type="number" min="0" max="10" step="1" class="form-control" bind:value={compPain} />
								</div>
								<div class="col-sm-4">
									<label for="cMental" class="form-label">Mental (1–5)</label>
									<input id="cMental" name="mentalScore" type="number" min="1" max="5" step="1" class="form-control" bind:value={compMental} />
								</div>
								{#if caps.isCoach}
									<div class="col-sm-4">
										<label for="cStatus" class="form-label">Status (Coach)</label>
										<select id="cStatus" name="status" class="form-select" bind:value={compStatus}>
											{#each allowedStatuses as status}
												<option value={status}>{completedStatusLabel(status)}</option>
											{/each}
										</select>
									</div>
								{/if}
								<div class="col-12">
									<label for="cComment" class="form-label">Kommentar</label>
									<textarea id="cComment" name="feedbackComment" rows="2" maxlength="2000" class="form-control" bind:value={compComment}></textarea>
								</div>
							</div>
							<button type="submit" class="btn btn-primary mt-3" data-loading-text="Wird gespeichert...">Feedback speichern</button>
						</form>
					</section>
				{:else}
					{#if workout.description}
						<section aria-label="Beschreibung" class="mb-3">
							<div class="small text-muted mb-1">Beschreibung</div>
							<div class="workout-description" data-testid="workout-description">{@html renderMarkdown(workout.description)}</div>
						</section>
					{/if}
					<section aria-label="Geplant und absolviert" class="mb-3">
						<div class="table-responsive">
							<table class="table table-sm align-middle mb-2">
								<thead>
									<tr><th scope="col"></th><th scope="col">Geplant</th><th scope="col">Absolviert</th></tr>
								</thead>
								<tbody>
									<tr>
										<th scope="row">Distanz</th>
										<td>{formatNum(workout.distanceKm)} km</td>
										<td>{completed ? `${formatNum(completed.actualDistanceKm)} km` : '–'}</td>
									</tr>
									<tr>
										<th scope="row">Dauer</th>
										<td>{formatDuration(workout.durationMinutes)}</td>
										<td>{completed ? formatDuration(completed.actualDurationMinutes) : '–'}</td>
									</tr>
									<tr>
										<th scope="row">Pace</th>
										<td>{formatPace(plannedPace)}</td>
										<td>{completed ? formatPace(completed.averagePaceMinPerKm) : '–'}</td>
									</tr>
									{#if completed && completed.elevationGainMeters != null}
										<tr><th scope="row">Höhenmeter</th><td>–</td><td>+{formatNum(completed.elevationGainMeters, 0)} m</td></tr>
									{/if}
									{#if completed && completed.averageHeartRate != null}
										<tr>
											<th scope="row">Puls</th>
											<td>–</td>
											<td>Ø {formatNum(completed.averageHeartRate, 0)}{#if completed.maxHeartRate} · max {completed.maxHeartRate}{/if} bpm</td>
										</tr>
									{/if}
								</tbody>
							</table>
						</div>
						{#if completed}
							<div class="small">
								RPE <strong>{completed.rpe ?? '–'}</strong>/10 · Schmerz <strong>{completed.painLevel ?? '–'}</strong>/10 · Mental <strong>{completed.mentalScore ?? '–'}</strong>/5
							</div>
							{#if completed.feedbackComment}<div class="small text-muted fst-italic mt-1">«{completed.feedbackComment}»</div>{/if}
						{:else}
							<div class="small text-muted">
								{workout.workoutState === 'GPX_REQUIRED' ? 'Für diese Einheit wird ein GPX-Track benötigt.' : 'Noch nicht absolviert – der Abschluss erfolgt mit dem GPX-Upload.'}
							</div>
						{/if}
						{#if comparison}
							<div class="small border-top mt-2 pt-2" aria-label="Vergleich geplant und absolviert">
								<strong>Vergleich geplant / absolviert</strong>
								{#if comparisonMetric(comparison, 'distanceKm', 1, 'km')}<div>Distanz: {comparisonMetric(comparison, 'distanceKm', 1, 'km')}</div>{/if}
								{#if comparisonMetric(comparison, 'durationMinutes', 0, 'min')}<div>Zeit: {comparisonMetric(comparison, 'durationMinutes', 0, 'min')}</div>{/if}
								{#if comparisonMetric(comparison, 'elevationGainMeters', 0, 'm')}<div>Höhenmeter: {comparisonMetric(comparison, 'elevationGainMeters', 0, 'm')}</div>{/if}
							</div>
						{:else if comparisonError}
							<div class="small text-warning mt-2" role="status">{comparisonError}</div>
						{/if}
					</section>

					<div class="d-flex flex-wrap gap-2">
						{#if caps.canAssign}
							<form method="POST" action={actionUrl('assignToMe', page.url.searchParams)} use:enhance={submitHandler('assign')}>
								<input type="hidden" name="workoutId" value={workout.id} />
								<button type="submit" class="btn btn-outline-primary btn-sm" data-loading-text="Wird zugewiesen...">Mir zuweisen</button>
							</form>
						{/if}
						{#if caps.canDelete}
							<button type="button" class="btn btn-outline-danger btn-sm" onclick={() => (mode = 'delete')}>Einheit löschen</button>
						{/if}
						{#if completed && caps.canDeleteCompleted}
							<button type="button" class="btn btn-outline-danger btn-sm" onclick={() => (mode = 'deleteCompleted')}>Absolviert-Daten löschen</button>
						{/if}
					</div>
					{#if errors.assign}<div class="alert alert-danger py-2 mt-2" role="alert">{errors.assign}</div>{/if}
				{/if}
			</div>

			<div class="modal-footer">
				<button type="button" class="btn btn-secondary" onclick={onclose}>Schliessen</button>
			</div>
		</div>
	</div>
</div>

<style>
	.workout-modal {
		background-color: rgba(15, 23, 42, 0.55);
		overflow-y: auto;
	}
	.workout-description {
		overflow-wrap: anywhere;
	}
</style>
