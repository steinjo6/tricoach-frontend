<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import { guardedEnhance } from '#lib/form-submit.js';
	import { MAX_GPX_BYTES, checkGpxXml, validateGpxFile } from '#lib/gpx.js';
	import {
		comparisonMetric,
		completedStatusClass,
		completedStatusLabel,
		formatDuration,
		formatNum,
		formatPace,
		sportMeta,
		workoutStateClass,
		workoutStateLabel
	} from '#lib/workout-view.js';

	/**
	 * Detail-/Bearbeiten-Dialog für geplante und abgeschlossene Einheiten.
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
		onclose
	} = $props();

	const COMPLETED_STATUS_ORDER = ['RECORDED', 'FEEDBACK_GIVEN', 'FLAGGED', 'REVIEWED'];

	let mode = $state('details'); // details | delete | deleteCompleted | complete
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
	let gpxDone = $derived(workout.workoutState === 'COMPLETED_WITH_GPX');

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

	let finishRpe = $state(5);
	let finishPain = $state(0);
	let finishMental = $state(3);
	let finishComment = $state('');

	let gpxFile = $state(null);
	let gpxProblem = $state('');
	let gpxChecking = $state(false);

	let errors = $state({ edit: '', completed: '', gpx: '', remove: '', removeCompleted: '', complete: '', assign: '' });

	let finishValid = $derived(
		Number.isInteger(Number(finishRpe)) && Number(finishRpe) >= 1 && Number(finishRpe) <= 10 &&
			Number.isInteger(Number(finishPain)) && Number(finishPain) >= 0 && Number(finishPain) <= 10 &&
			Number.isInteger(Number(finishMental)) && Number(finishMental) >= 1 && Number(finishMental) <= 5
	);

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

	async function onGpxChange(event) {
		const file = event.currentTarget.files?.[0] ?? null;
		gpxFile = null;
		gpxProblem = '';
		if (!file) return;

		const fileProblem = validateGpxFile(file);
		if (fileProblem) {
			gpxProblem = fileProblem;
			return;
		}
		gpxChecking = true;
		try {
			const xmlProblem = checkGpxXml(await file.text());
			if (xmlProblem) gpxProblem = xmlProblem;
			else gpxFile = file;
		} catch {
			gpxProblem = 'Die Datei konnte nicht gelesen werden.';
		} finally {
			gpxChecking = false;
		}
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

			<div class="modal-body">
				{#if mode === 'delete'}
					<form method="POST" action={actionUrl('deleteWorkout', page.url.searchParams)} use:enhance={submitHandler('remove')}>
						<input type="hidden" name="workoutId" value={workout.id} />
						{#if errors.remove}<div class="alert alert-danger py-2" role="alert">{errors.remove}</div>{/if}
						<p class="mb-1">Soll die geplante Einheit <strong>{workout.title || sport.label}</strong> wirklich gelöscht werden?</p>
						<p class="text-muted small">Eine zugehörige durchgeführte Einheit wird dabei ebenfalls entfernt.</p>
						<div class="d-flex gap-2">
							<button type="button" class="btn btn-secondary" onclick={() => (mode = 'details')}>Abbrechen</button>
							<button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Endgültig löschen</button>
						</div>
					</form>
				{:else if mode === 'deleteCompleted' && completed}
					<form method="POST" action={actionUrl('deleteCompletedWorkout', page.url.searchParams)} use:enhance={submitHandler('removeCompleted')}>
						<input type="hidden" name="completedId" value={completed.id} />
						{#if errors.removeCompleted}<div class="alert alert-danger py-2" role="alert">{errors.removeCompleted}</div>{/if}
						<p class="mb-1">Soll die durchgeführte Einheit (Ist-Daten, Feedback und GPX) von <strong>{workout.title || sport.label}</strong> wirklich gelöscht werden?</p>
						<p class="text-muted small">Die geplante Einheit bleibt erhalten und wird wieder auf offen gesetzt.</p>
						<div class="d-flex gap-2">
							<button type="button" class="btn btn-secondary" onclick={() => (mode = 'details')}>Abbrechen</button>
							<button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Ist löschen</button>
						</div>
					</form>
				{:else if mode === 'complete'}
					<form method="POST" action={actionUrl('completeMyWorkout', page.url.searchParams)} use:enhance={submitHandler('complete')}>
						<input type="hidden" name="workoutId" value={workout.id} />
						{#if errors.complete}<div class="alert alert-danger py-2" role="alert">{errors.complete}</div>{/if}
						<div class="row g-3">
							<div class="col-md-4">
								<label for="finishRpe" class="form-label">RPE (1–10)</label>
								<input id="finishRpe" name="rpe" type="number" min="1" max="10" step="1" class="form-control" bind:value={finishRpe} required />
								<div class="form-text">1 = sehr leicht, 10 = maximal</div>
							</div>
							<div class="col-md-4">
								<label for="finishPain" class="form-label">Schmerz (0–10): <span class="badge bg-secondary">{finishPain}</span></label>
								<input id="finishPain" name="painLevel" type="range" min="0" max="10" step="1" class="form-range" bind:value={finishPain} required />
							</div>
							<div class="col-md-4">
								<label for="finishMental" class="form-label">Mental (1–5)</label>
								<select id="finishMental" name="mentalScore" class="form-select" bind:value={finishMental} required>
									<option value={1}>1 – Sehr erschöpft</option>
									<option value={2}>2 – Eher erschöpft</option>
									<option value={3}>3 – Ausgeglichen</option>
									<option value={4}>4 – Motiviert</option>
									<option value={5}>5 – Top motiviert</option>
								</select>
							</div>
							<div class="col-12">
								<label for="finishComment" class="form-label">Kommentar (optional)</label>
								<textarea id="finishComment" name="feedbackComment" rows="3" maxlength="2000" class="form-control" bind:value={finishComment} placeholder="Wie hat sich das Training angefühlt?"></textarea>
							</div>
						</div>
						{#if !finishValid}
							<div class="alert alert-warning py-2 mt-3 mb-0" role="alert">Bitte gültige Werte für RPE (1–10), Schmerz (0–10) und Mental (1–5) angeben.</div>
						{/if}
						<div class="d-flex gap-2 mt-3">
							<button type="button" class="btn btn-secondary" onclick={() => (mode = 'details')}>Zurück</button>
							<button type="submit" class="btn btn-success" disabled={!finishValid} data-loading-text="Wird gespeichert...">Abschliessen &amp; Feedback senden</button>
						</div>
					</form>
				{:else}
					<section aria-label="Soll und Ist" class="mb-4">
						<div class="table-responsive">
							<table class="table table-sm align-middle mb-2">
								<thead>
									<tr><th scope="col"></th><th scope="col">Soll</th><th scope="col">Ist</th></tr>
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
								{workout.workoutState === 'GPX_REQUIRED' ? 'Für diese Einheit wird ein GPX-Track benötigt.' : 'Noch nicht durchgeführt.'}
							</div>
						{/if}
						{#if comparison}
							<div class="small border-top mt-2 pt-2" aria-label="Soll-Ist-Vergleich">
								<strong>Soll-Ist-Vergleich</strong>
								{#if comparisonMetric(comparison, 'distanceKm', 1, 'km')}<div>Distanz: {comparisonMetric(comparison, 'distanceKm', 1, 'km')}</div>{/if}
								{#if comparisonMetric(comparison, 'durationMinutes', 0, 'min')}<div>Zeit: {comparisonMetric(comparison, 'durationMinutes', 0, 'min')}</div>{/if}
								{#if comparisonMetric(comparison, 'elevationGainMeters', 0, 'm')}<div>Höhenmeter: {comparisonMetric(comparison, 'elevationGainMeters', 0, 'm')}</div>{/if}
							</div>
						{:else if comparisonError}
							<div class="small text-warning mt-2" role="status">{comparisonError}</div>
						{/if}
					</section>

					<div class="d-flex flex-wrap gap-2 mb-4">
						{#if caps.canAssign}
							<form method="POST" action={actionUrl('assignToMe', page.url.searchParams)} use:enhance={submitHandler('assign')}>
								<input type="hidden" name="workoutId" value={workout.id} />
								<button type="submit" class="btn btn-outline-primary btn-sm" data-loading-text="Wird zugewiesen...">Mir zuweisen</button>
							</form>
						{/if}
						{#if caps.canComplete}
							<button type="button" class="btn btn-success btn-sm" onclick={() => (mode = 'complete')}>Einheit abschliessen</button>
						{/if}
						{#if caps.canDelete}
							<button type="button" class="btn btn-outline-danger btn-sm" onclick={() => (mode = 'delete')}>Einheit löschen</button>
						{/if}
						{#if completed && caps.canDeleteCompleted}
							<button type="button" class="btn btn-outline-danger btn-sm" onclick={() => (mode = 'deleteCompleted')}>Ist löschen</button>
						{/if}
					</div>
					{#if errors.assign}<div class="alert alert-danger py-2" role="alert">{errors.assign}</div>{/if}

					{#if caps.canEdit}
						<section aria-label="Geplante Einheit bearbeiten" class="mb-4">
							<h3 class="h6">Geplante Einheit bearbeiten</h3>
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
										<input id="mDesc" name="description" class="form-control" bind:value={editDescription} />
									</div>
									<div class="col-sm-4">
										<label for="mDate" class="form-label">Datum</label>
										<input id="mDate" name="scheduledDate" type="date" class="form-control" bind:value={editDate} required />
									</div>
									<div class="col-sm-4">
										<label for="mDuration" class="form-label">Soll-Dauer (min)</label>
										<input id="mDuration" name="durationMinutes" type="number" min="1" step="1" class="form-control" bind:value={editDuration} required />
									</div>
									<div class="col-sm-4">
										<label for="mDistance" class="form-label">Soll-Distanz (km)</label>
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
								<button type="submit" class="btn btn-primary btn-sm mt-3" data-loading-text="Wird gespeichert...">Änderungen speichern</button>
							</form>
						</section>
					{/if}

					{#if completed && caps.canEditCompleted}
						<section aria-label="Ist-Daten und Feedback" class="mb-4">
							<h3 class="h6">Ist-Daten &amp; Feedback</h3>
							<form method="POST" action={actionUrl('updateCompletedWorkout', page.url.searchParams)} use:enhance={submitHandler('completed')}>
								<input type="hidden" name="completedId" value={completed.id} />
								{#if errors.completed}<div class="alert alert-danger py-2" role="alert">{errors.completed}</div>{/if}
								<div class="row g-2">
									<div class="col-sm-4">
										<label for="cDuration" class="form-label">Ist-Dauer (min)</label>
										<input id="cDuration" name="actualDurationMinutes" type="number" min="0" step="0.1" class="form-control" bind:value={compDuration} />
									</div>
									<div class="col-sm-4">
										<label for="cDistance" class="form-label">Ist-Distanz (km)</label>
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
								<button type="submit" class="btn btn-primary btn-sm mt-3" data-loading-text="Wird gespeichert...">Feedback speichern</button>
							</form>
						</section>
					{/if}

					{#if caps.canUploadGpx && !gpxDone}
						<section aria-label="GPX hochladen" class="mb-2">
							<h3 class="h6">GPX hochladen</h3>
							<form method="POST" action={actionUrl('uploadGpx', page.url.searchParams)} enctype="multipart/form-data" use:enhance={submitHandler('gpx')}>
								<input type="hidden" name="workoutId" value={workout.id} />
								{#if errors.gpx}<div class="alert alert-danger py-2" role="alert">{errors.gpx}</div>{/if}
								<label for="gpxFile" class="form-label">GPX-Datei (.gpx, max. {MAX_GPX_BYTES / 1024 / 1024} MB)</label>
								<input id="gpxFile" name="file" type="file" class="form-control" accept=".gpx,application/gpx+xml,application/xml,text/xml" onchange={onGpxChange} required />
								{#if gpxProblem}<div class="text-danger small mt-1" role="alert">{gpxProblem}</div>{/if}
								{#if gpxChecking}<div class="text-muted small mt-1" role="status">Datei wird geprüft…</div>{/if}
								<div class="row g-2 mt-1">
									<div class="col-sm-4">
										<label for="gRpe" class="form-label">RPE (1–10)</label>
										<input id="gRpe" name="rpe" type="number" min="1" max="10" step="1" class="form-control" placeholder="optional" />
									</div>
									<div class="col-sm-4">
										<label for="gPain" class="form-label">Schmerz (0–10)</label>
										<input id="gPain" name="painLevel" type="number" min="0" max="10" step="1" class="form-control" placeholder="optional" />
									</div>
									<div class="col-sm-4">
										<label for="gMental" class="form-label">Mental (1–5)</label>
										<select id="gMental" name="mentalScore" class="form-select">
											<option value="">optional</option>
											<option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option>
										</select>
									</div>
									<div class="col-12">
										<label for="gComment" class="form-label">Kommentar (optional)</label>
										<textarea id="gComment" name="feedbackComment" rows="2" maxlength="2000" class="form-control"></textarea>
									</div>
								</div>
								<button type="submit" class="btn btn-primary btn-sm mt-3" disabled={!gpxFile || gpxChecking} data-loading-text="Wird analysiert...">GPX analysieren &amp; speichern</button>
							</form>
						</section>
					{/if}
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
</style>
