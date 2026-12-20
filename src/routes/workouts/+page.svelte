<script>
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { actionUrl } from '#lib/form-action.js';
  import { guardedEnhance } from '#lib/form-submit.js';
  import PerformanceBoard from '#lib/components/PerformanceBoard.svelte';
  import SpontaneousGpxModal from '#lib/components/SpontaneousGpxModal.svelte';
  import StateNotice from '#lib/components/StateNotice.svelte';
  import WorkoutModal from '#lib/components/WorkoutModal.svelte';
  import { toIsoDate } from '#lib/calendar.js';
  import { renderMarkdown } from '#lib/ui-helpers.js';
  import {
    completedStatusClass,
    completedStatusLabel,
    formatDuration,
    formatNum,
    formatPace,
    pickNextWorkout,
    sportMeta,
    workoutCaps,
    workoutStateClass,
    workoutStateLabel
  } from '#lib/workout-view.js';

  let { data, form } = $props();
  let {
    user,
    workouts,
    races,
    athletes,
    completedByWorkoutId,
    comparisonByWorkoutId,
    comparisonErrorsByWorkoutId,
    nrOfPages,
    currentPage,
    athleteId,
    isCoach,
    isAthlete,
    scope,
    loadError,
    performance,
    draft
  } = $derived(data);

  let currentUserEmail = $derived(user?.email || '');
  let split = $derived(pickNextWorkout(workouts, toIsoDate(new Date())));
  let next = $derived(split.next);
  let rest = $derived(split.rest);
  let canToggle = $derived(workouts.length > 0 && (rest.length > 0 || !next));
  let canUpload = $derived(scope === 'OWN' && (isAthlete || isCoach));
  let openWorkoutId = $state(null);
  let openTab = $state('');
  let showAll = $state(false);
  let showSpontaneous = $state(false);
  let openWorkout = $derived(openWorkoutId ? workouts.find((item) => item.id === openWorkoutId) ?? null : null);
  let coachAthleteId = $state(untrack(() => data.athleteId || ''));
  let createErrors = $state({ own: '', coach: '' });
  let showOwnForm = $state(untrack(() => Boolean(data.draft)));
  let showCoachForm = $state(untrack(() => Boolean(data.draft)));

  let coachSelectableRaces = $derived(coachAthleteId ? races.filter((r) => r.athleteId === coachAthleteId) : races);
  let isAthletesScope = $derived(isCoach && scope === 'ATHLETES');
  let showCoachEmptyState = $derived(isAthletesScope && athletes.length === 0);
  let pageMessage = $derived(form?.message && form?.success ? form.message : '');

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function athleteLabel(workout) {
    const athlete = athletes.find((item) => item.id === workout.athleteId);
    return workout.athleteName || athlete?.name || 'Athlet';
  }

  function resultHandler(key) {
    return guardedEnhance(
      async ({ result, update }) => {
        if (result.type === 'failure') {
          createErrors[key] = result.data?.message || 'Speichern fehlgeschlagen.';
          return;
        }
        await update({ reset: result.type === 'success' });
      },
      () => (createErrors[key] = '')
    );
  }

  function openModal(id, tab) {
    openTab = tab;
    openWorkoutId = id;
  }

  function plannedPace(workout) {
    return Number(workout.distanceKm) > 0 && Number(workout.durationMinutes) > 0
      ? Number(workout.durationMinutes) / Number(workout.distanceKm)
      : null;
  }

  function raceLabel(raceId) {
    const race = raceId ? races.find((item) => item.id === raceId) : null;
    return race ? `${race.name} (${race.raceDate})` : null;
  }

  function pageHref(page) {
    const params = new URLSearchParams({ scope, pageNumber: String(page) });
    if (athleteId) params.set('athleteId', athleteId);
    return `/workouts?${params}`;
  }
</script>

<svelte:head>
  <title>Einheiten | TriCoach</title>
</svelte:head>

<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
  <div>
    <h1 class="h2 mb-1">{isAthletesScope ? 'Athleten-Einheiten' : 'Meine Einheiten'}</h1>
    <p class="text-muted mb-0">
      {isAthletesScope
        ? 'Einheiten von Athleten mit aktiver Coaching-Verbindung.'
        : 'Deine eigenen geplanten und absolvierten Einheiten.'}
    </p>
  </div>
  <div class="d-flex flex-wrap gap-2">
  {#if canUpload}
    <button type="button" class="btn btn-primary" onclick={() => (showSpontaneous = true)}>Spontane Einheit / GPX hochladen</button>
  {/if}
  {#if isCoach}
    <div class="btn-group" role="group" aria-label="Einheitenbereich">
      <a href="/workouts?scope=OWN" class="btn {scope === 'OWN' ? 'btn-primary' : 'btn-outline-primary'}">Eigene Einheiten</a>
      <a href="/workouts?scope=ATHLETES" class="btn {scope === 'ATHLETES' ? 'btn-primary' : 'btn-outline-primary'}">Athleten-Einheiten</a>
    </div>
  {/if}
  </div>
</div>

{#if loadError}
  <StateNotice kind="error" message={loadError} actionHref={`/workouts?scope=${scope}&pageNumber=${currentPage}`} actionLabel="Erneut laden" />
{/if}

{#if pageMessage}
  <div class="alert alert-success" role="status">{pageMessage}</div>
{:else if form?.message && form?.success === false && !openWorkout}
  <div class="alert alert-danger" role="alert">{form.message}</div>
{/if}

{#if scope === 'OWN'}
  <PerformanceBoard {performance} />
{/if}

{#if isAthletesScope}
  {#if showCoachEmptyState}
    <StateNotice
      kind="empty"
      title="Noch keine verbundenen Athleten"
      message="Als Coach siehst und planst du Einheiten erst, wenn ein Athlet deine Coaching-Anfrage angenommen hat."
      actionHref="/coaching"
      actionLabel="Zu den Coaching-Anfragen"
    />
  {:else}
    <form method="GET" action="/workouts" class="row g-2 align-items-end mb-3">
      <input type="hidden" name="scope" value="ATHLETES" />
      <div class="col-sm-8 col-md-5">
        <label for="athleteFilter" class="form-label">Athlet filtern</label>
        <select id="athleteFilter" name="athleteId" class="form-select" value={athleteId}>
          <option value="">Alle verbundenen Athleten</option>
          {#each athletes as athlete}
            <option value={athlete.id} selected={athlete.id === athleteId}>{athlete.name || 'Athlet'}</option>
          {/each}
        </select>
      </div>
      <div class="col-auto"><button type="submit" class="btn btn-outline-primary">Filtern</button></div>
    </form>

    <details class="card shadow-sm mb-4" bind:open={showCoachForm}>
      <summary class="card-header fw-semibold" style="cursor: pointer;">Einheit für einen Athleten planen</summary>
      <div class="card-body">
        {#if createErrors.coach}<div class="alert alert-danger py-2" role="alert">{createErrors.coach}</div>{/if}
        <form method="POST" action={actionUrl('createWorkout', page.url.searchParams, { drop: ['draft'] })} use:enhance={resultHandler('coach')}>
          <div class="row g-2">
            <div class="col-md-6">
              <label for="athleteId" class="form-label">Athlet <span class="text-danger">*</span></label>
              <select class="form-select" id="athleteId" name="athleteId" bind:value={coachAthleteId} required>
                <option value="">Athlet auswählen</option>
                {#each athletes as athlete}
                  <option value={athlete.id}>{athlete.name || 'Athlet'}</option>
                {/each}
              </select>
            </div>
            <div class="col-md-6">
              <label for="coachTitle" class="form-label">Titel <span class="text-danger">*</span></label>
              <input id="coachTitle" name="title" class="form-control" value={draft?.title ?? ''} placeholder="z. B. Intervalltraining" required />
            </div>
            <div class="col-12">
              <label for="coachDescription" class="form-label">Beschreibung &amp; Vorgaben</label>
              <textarea id="coachDescription" name="description" rows="2" class="form-control" placeholder="z. B. 10 min Einlaufen, 3 × 10 min Schwelle, 10 min Auslaufen">{draft?.description ?? ''}</textarea>
              <div class="form-text">Intervallstrukturen werden als Text erfasst (siehe README).</div>
            </div>
            <div class="col-6 col-md-3">
              <label for="sportType" class="form-label">Sportart</label>
              <select class="form-select" id="sportType" name="sportType" required>
                <option value="SWIM" selected={draft?.sportType === 'SWIM'}>Schwimmen</option>
                <option value="BIKE" selected={draft?.sportType === 'BIKE'}>Rad</option>
                <option value="RUN" selected={!draft || draft.sportType === 'RUN'}>Laufen</option>
              </select>
            </div>
            <div class="col-6 col-md-3">
              <label for="coachDuration" class="form-label">Geplante Dauer (min)</label>
              <input id="coachDuration" name="durationMinutes" type="number" min="1" step="1" class="form-control" value={draft?.durationMinutes || 45} required />
            </div>
            <div class="col-6 col-md-3">
              <label for="coachDistance" class="form-label">Distanz (km)</label>
              <input id="coachDistance" name="distanceKm" type="number" min="0" step="0.1" class="form-control" value={draft?.distanceKm ?? ''} placeholder="10.5" required />
            </div>
            <div class="col-6 col-md-3">
              <label for="coachDate" class="form-label">Datum</label>
              <input id="coachDate" name="scheduledDate" type="date" class="form-control" value={draft?.scheduledDate || today()} required />
            </div>
            <div class="col-12">
              <label for="coachRaceId" class="form-label">Zielwettkampf (optional)</label>
              <select id="coachRaceId" name="raceId" class="form-select">
                <option value="">Kein Zielwettkampf</option>
                {#each coachSelectableRaces as race}
                  <option value={race.id}>{race.name} ({race.raceDate})</option>
                {/each}
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary mt-3" data-loading-text="Wird geplant...">Einheit planen &amp; zuweisen</button>
        </form>
      </div>
    </details>
  {/if}
{:else}
  <details class="card shadow-sm mb-4" bind:open={showOwnForm}>
    <summary class="card-header fw-semibold" style="cursor: pointer;">Eigene Einheit erstellen</summary>
    <div class="card-body">
      {#if draft}
        <div class="alert alert-info py-2 small" role="note">Entwurf übernommen – bitte prüfen und speichern.</div>
      {/if}
      {#if createErrors.own}<div class="alert alert-danger py-2" role="alert">{createErrors.own}</div>{/if}
      <form method="POST" action={actionUrl('createMyWorkout', page.url.searchParams, { drop: ['draft'] })} use:enhance={resultHandler('own')}>
        <div class="row g-2">
          <div class="col-md-6">
            <label for="myTitle" class="form-label">Titel</label>
            <input id="myTitle" name="title" class="form-control" value={draft?.title ?? ''} placeholder="z. B. Lockere Ausdauerfahrt" required />
          </div>
          <div class="col-md-6">
            <label for="myDescription" class="form-label">Beschreibung</label>
            <input id="myDescription" name="description" class="form-control" value={draft?.description ?? ''} placeholder="z. B. GA1 Grundlagenausdauer" />
          </div>
          <div class="col-6 col-md-3">
            <label for="mySportType" class="form-label">Sportart</label>
            <select id="mySportType" name="sportType" class="form-select" required>
              <option value="SWIM" selected={draft?.sportType === 'SWIM'}>Schwimmen</option>
              <option value="BIKE" selected={draft?.sportType === 'BIKE'}>Rad</option>
              <option value="RUN" selected={!draft || draft.sportType === 'RUN'}>Laufen</option>
            </select>
          </div>
          <div class="col-6 col-md-3">
            <label for="myDuration" class="form-label">Geplante Dauer (min)</label>
            <input id="myDuration" name="durationMinutes" type="number" min="1" step="1" class="form-control" value={draft?.durationMinutes ?? ''} placeholder="60" required />
          </div>
          <div class="col-6 col-md-3">
            <label for="myDistance" class="form-label">Distanz (km)</label>
            <input id="myDistance" name="distanceKm" type="number" min="0" step="0.1" class="form-control" value={draft?.distanceKm ?? ''} placeholder="25.0" />
          </div>
          <div class="col-6 col-md-3">
            <label for="myDate" class="form-label">Datum</label>
            <input id="myDate" name="scheduledDate" type="date" class="form-control" value={draft?.scheduledDate || today()} required />
          </div>
          <div class="col-12">
            <label for="myRaceId" class="form-label">Zielwettkampf (optional)</label>
            <select id="myRaceId" name="raceId" class="form-select">
              <option value="">Kein Zielwettkampf</option>
              {#each races as race}
                <option value={race.id}>{race.name} ({race.raceDate})</option>
              {/each}
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary mt-3" data-loading-text="Wird gespeichert...">Einheit speichern</button>
      </form>
    </div>
  </details>
{/if}

{#snippet workoutCard(workout, { highlight = false } = {})}
  {@const completed = completedByWorkoutId?.[workout.id]}
  {@const sport = sportMeta(workout.sportType)}
  {@const race = raceLabel(workout.raceId)}
  {@const caps = workoutCaps({ workout, completed, email: currentUserEmail, isCoach, isAthlete, scope })}
  <article class="card h-100 shadow-sm workout-card" data-testid="workout-card" style="border-left: 5px solid {sport.color};">
    <div class="card-body">
      {#if highlight}<div class="text-uppercase small fw-bold text-primary mb-1">Nächste Einheit</div>{/if}
      <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div class="min-w-0">
          <h3 class="h6 mb-1 text-truncate">
            <span aria-hidden="true">{sport.icon}</span>
            {workout.title || sport.label}
          </h3>
          <div class="small text-muted">
            {sport.label} · {workout.scheduledDate || 'ohne Datum'}{#if isAthletesScope} · {athleteLabel(workout)}{/if}
          </div>
          {#if race}<div class="small text-muted">🏁 {race}</div>{/if}
        </div>
        <div class="text-end flex-shrink-0">
          <span class="badge {workoutStateClass(workout.workoutState)}">{workoutStateLabel(workout.workoutState)}</span>
          {#if completed}
            <div class="mt-1"><span class="badge {completedStatusClass(completed.status)}">{completedStatusLabel(completed.status)}</span></div>
          {/if}
        </div>
      </div>

      {#if workout.description}
        <div class="small mb-2 workout-description" data-testid="workout-description">{@html renderMarkdown(workout.description)}</div>
      {/if}

      <div class="row g-2 small text-center metric-row">
        <div class="col-4">
          <div class="text-muted">Distanz</div>
          <div><strong>{formatNum(workout.distanceKm)} km</strong></div>
          <div class="text-muted">{completed ? `Absolviert ${formatNum(completed.actualDistanceKm)} km` : 'Absolviert –'}</div>
        </div>
        <div class="col-4">
          <div class="text-muted">Dauer</div>
          <div><strong>{formatDuration(workout.durationMinutes)}</strong></div>
          <div class="text-muted">{completed ? `Absolviert ${formatDuration(completed.actualDurationMinutes)}` : 'Absolviert –'}</div>
        </div>
        <div class="col-4">
          <div class="text-muted">Pace</div>
          <div><strong>{formatPace(plannedPace(workout))}</strong></div>
          <div class="text-muted">{completed ? `Absolviert ${formatPace(completed.averagePaceMinPerKm)}` : 'Absolviert –'}</div>
        </div>
      </div>
    </div>
    <div class="card-footer bg-transparent d-flex flex-wrap gap-2">
      {#if caps.canUploadGpx}
        <button type="button" class="btn btn-sm btn-primary" onclick={() => openModal(workout.id, 'gpx')}>GPX hochladen</button>
      {/if}
      <button type="button" class="btn btn-sm {caps.canUploadGpx ? 'btn-outline-secondary' : 'btn-primary'}" onclick={() => openModal(workout.id, 'details')}>Details</button>
    </div>
  </article>
{/snippet}

<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
  <h2 class="h4 mb-0">{isAthletesScope ? 'Einheiten deiner Athleten' : 'Deine Einheiten'}</h2>
  {#if canToggle}
    <button type="button" class="btn btn-outline-secondary btn-sm" aria-expanded={showAll} aria-controls="all-workouts" onclick={() => (showAll = !showAll)}>
      {showAll ? 'Nur nächste Einheit anzeigen' : `Alle Einheiten anzeigen (${workouts.length})`}
    </button>
  {/if}
</div>

{#if workouts && workouts.length > 0}
  <div class="row g-3" id="all-workouts">
    {#if next}
      <div class="col-12 col-lg-6">{@render workoutCard(next, { highlight: true })}</div>
    {:else if !showAll}
      <div class="col-12">
        <div class="alert alert-light border mb-0" role="status">
          Keine offene Einheit – alle geplanten Einheiten sind absolviert. Über «Alle Einheiten anzeigen» siehst du den Verlauf.
        </div>
      </div>
    {/if}
    {#if showAll}
      {#each rest as workout (workout.id)}
        <div class="col-12 col-lg-6">{@render workoutCard(workout)}</div>
      {/each}
    {/if}
  </div>
{:else if !loadError && !showCoachEmptyState}
  <StateNotice
    kind="empty"
    title="Keine Einheiten vorhanden"
    message={isAthletesScope ? 'Für deine Athleten sind noch keine Einheiten geplant.' : 'Erstelle oben deine erste Einheit oder lade eine spontane Einheit per GPX hoch.'}
  />
{/if}
{#if nrOfPages > 1}
  <nav aria-label="Seitennavigation" class="mt-3">
    <ul class="pagination flex-wrap">
      {#each Array(nrOfPages) as _, i}
        <li class="page-item" class:active={currentPage === i + 1}>
          <a class="page-link" href={pageHref(i + 1)}>{i + 1}</a>
        </li>
      {/each}
    </ul>
  </nav>
{/if}

{#if openWorkout}
  <WorkoutModal
    workout={openWorkout}
    completed={completedByWorkoutId?.[openWorkout.id] ?? null}
    comparison={comparisonByWorkoutId?.[openWorkout.id] ?? null}
    comparisonError={comparisonErrorsByWorkoutId?.[openWorkout.id] ?? ''}
    {races}
    athleteLabel={isAthletesScope ? athleteLabel(openWorkout) : ''}
    caps={workoutCaps({ workout: openWorkout, completed: completedByWorkoutId?.[openWorkout.id], email: currentUserEmail, isCoach, isAthlete, scope })}
    initialTab={openTab}
    onclose={() => (openWorkoutId = null)}
  />
{/if}

{#if showSpontaneous}
  <SpontaneousGpxModal onclose={() => (showSpontaneous = false)} />
{/if}

<style>
  .workout-card:hover {
    box-shadow: 0 6px 18px rgba(15, 23, 42, 0.1) !important;
  }
  .metric-row {
    background: #f8fafc;
    border-radius: 0.5rem;
    padding: 0.5rem 0.25rem;
  }
</style>
