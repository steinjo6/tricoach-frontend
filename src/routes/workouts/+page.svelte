<script>
  import { enhance } from '$app/forms';

  let { data, form } = $props();
  let {
    user,
    workouts,
    races,
    athletes,
    completedByWorkoutId,
    nrOfPages,
    currentPage,
    isCoach,
    isAthlete,
    loadError
  } = $derived(data);

  let currentUserEmail = $derived(user?.email || user?.name);

  function getTodayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  let coachAthleteId = $state('');

  // Complete Workout Modal
  let activeWorkoutToComplete = $state(null);
  let rpe = $state(5);
  let painLevel = $state(0);
  let mentalScore = $state(3);
  let feedbackComment = $state('');
  let completeError = $state('');

  // GPX Upload Modal
  let activeWorkoutForGpx = $state(null);
  let gpxFile = $state(null);
  let gpxRpe = $state('');
  let gpxPainLevel = $state('');
  let gpxMentalScore = $state('');
  let gpxComment = $state('');
  let gpxError = $state('');

  // Edit Planned Workout Modal
  let editingWorkout = $state(null);
  let editTitle = $state('');
  let editDescription = $state('');
  let editSportType = $state('RUN');
  let editDurationMinutes = $state(45);
  let editDistanceKm = $state(0);
  let editScheduledDate = $state('');
  let editRaceId = $state('');
  let editWorkoutError = $state('');

  // Delete Planned Workout Modal
  let deletingWorkout = $state(null);
  let deleteWorkoutError = $state('');

  // Edit Completed Workout Feedback Modal
  let editingCompleted = $state(null);
  let editCompletedWorkoutTitle = $state('');
  let editCompRpe = $state('');
  let editCompPain = $state('');
  let editCompMental = $state('');
  let editCompComment = $state('');
  let editCompDuration = $state('');
  let editCompDistance = $state('');
  let editCompStatus = $state('');
  let editCompletedError = $state('');

  // Delete Completed Workout Modal
  let deletingCompleted = $state(null);
  let deletingCompletedTitle = $state('');
  let deleteCompletedError = $state('');

  const COMPLETED_STATUS_ORDER = ['RECORDED', 'FEEDBACK_GIVEN', 'FLAGGED', 'REVIEWED'];

  function statusBadgeClass(status) {
    if (status === 'REVIEWED') return 'bg-success';
    if (status === 'FLAGGED') return 'bg-danger';
    if (status === 'FEEDBACK_GIVEN') return 'bg-info text-dark';
    return 'bg-secondary';
  }

  function resolveRaceLabel(raceId) {
    if (!raceId) return null;
    const match = races?.find((r) => r.id === raceId);
    return match ? `${match.name} (${match.raceDate})` : raceId;
  }

  function canEditWorkout(workout) {
    return (
      isCoach ||
      (workout.assignedTo && workout.assignedTo === currentUserEmail) ||
      workout.createdByAthlete
    );
  }

  function canDeleteWorkout(workout) {
    return isCoach || Boolean(workout.createdByAthlete);
  }

  function availableRacesForAthlete(athleteId) {
    if (!races) return [];
    if (!athleteId) return races;
    return races.filter((r) => r.athleteId === athleteId);
  }

  function formatNum(val, decimals = 1) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
    return Number(val).toFixed(decimals);
  }

  function openCompleteModal(workout) {
    activeWorkoutToComplete = workout;
    rpe = 5;
    painLevel = 0;
    mentalScore = 3;
    feedbackComment = '';
    completeError = '';
  }

  function closeCompleteModal() {
    activeWorkoutToComplete = null;
    completeError = '';
  }

  function openGpxModal(workout) {
    activeWorkoutForGpx = workout;
    gpxFile = null;
    gpxRpe = '';
    gpxPainLevel = '';
    gpxMentalScore = '';
    gpxComment = '';
    gpxError = '';
  }

  function closeGpxModal() {
    activeWorkoutForGpx = null;
    gpxError = '';
  }

  function handleGpxFileChange(event) {
    const files = event.currentTarget.files;
    gpxFile = files && files.length > 0 ? files[0] : null;
  }

  function openEditWorkoutModal(workout) {
    editingWorkout = workout;
    editTitle = workout.title || '';
    editDescription = workout.description || '';
    editSportType = workout.sportType || 'RUN';
    editDurationMinutes = workout.durationMinutes ?? 45;
    editDistanceKm = workout.distanceKm ?? 0;
    editScheduledDate = workout.scheduledDate || getTodayIso();
    editRaceId = workout.raceId || '';
    editWorkoutError = '';
  }

  function closeEditWorkoutModal() {
    editingWorkout = null;
    editWorkoutError = '';
  }

  function openDeleteWorkoutModal(workout) {
    deletingWorkout = workout;
    deleteWorkoutError = '';
  }

  function closeDeleteWorkoutModal() {
    deletingWorkout = null;
    deleteWorkoutError = '';
  }

  function openEditCompletedModal(workout, completed) {
    editingCompleted = completed;
    editCompletedWorkoutTitle = workout.title || workout.sportType;
    editCompRpe = completed.rpe ?? '';
    editCompPain = completed.painLevel ?? '';
    editCompMental = completed.mentalScore ?? '';
    editCompComment = completed.feedbackComment || '';
    editCompDuration = completed.actualDurationMinutes ?? '';
    editCompDistance = completed.actualDistanceKm ?? '';
    editCompStatus = completed.status || 'RECORDED';
    editCompletedError = '';
  }

  function closeEditCompletedModal() {
    editingCompleted = null;
    editCompletedError = '';
  }

  function openDeleteCompletedModal(workout, completed) {
    deletingCompleted = completed;
    deletingCompletedTitle = workout.title || workout.sportType;
    deleteCompletedError = '';
  }

  function closeDeleteCompletedModal() {
    deletingCompleted = null;
    deleteCompletedError = '';
  }

  let isFeedbackValid = $derived(
    Number.isInteger(Number(rpe)) &&
      Number(rpe) >= 1 &&
      Number(rpe) <= 10 &&
      Number.isInteger(Number(painLevel)) &&
      Number(painLevel) >= 0 &&
      Number(painLevel) <= 10 &&
      Number.isInteger(Number(mentalScore)) &&
      Number(mentalScore) >= 1 &&
      Number(mentalScore) <= 5
  );

  let coachSelectableRaces = $derived(availableRacesForAthlete(coachAthleteId));
  let editWorkoutSelectableRaces = $derived(
    editingWorkout ? availableRacesForAthlete(editingWorkout.athleteId) : []
  );
  let allowedCompletedStatuses = $derived.by(() => {
    if (!editingCompleted) return COMPLETED_STATUS_ORDER;
    const currentIdx = COMPLETED_STATUS_ORDER.indexOf(editingCompleted.status || 'RECORDED');
    return currentIdx >= 0 ? COMPLETED_STATUS_ORDER.slice(currentIdx) : COMPLETED_STATUS_ORDER;
  });
</script>

{#if loadError}
  <div class="alert alert-warning" role="alert">{loadError}</div>
{/if}

{#if form?.success && form?.message}
  <div class="alert alert-success" role="alert">
    {form.message}
  </div>
{:else if form?.success}
  <div class="alert alert-success" role="alert">
    Aktion erfolgreich ausgeführt!
  </div>
{:else if form?.message && !activeWorkoutToComplete && !activeWorkoutForGpx && !editingWorkout && !deletingWorkout && !editingCompleted && !deletingCompleted}
  <div class="alert alert-danger" role="alert">
    {form.message}
  </div>
{/if}

{#if isCoach}
  <div class="row">
    <div class="col-lg-10 col-xl-8 mb-4">
      <div class="card shadow-sm border-primary">
        <div class="card-header bg-primary text-white py-2 d-flex justify-content-between align-items-center">
          <h2 class="h5 mb-0">Coach-Planer: Workout planen &amp; Athlet zuweisen (Mockup 03)</h2>
          <span class="badge bg-light text-primary">Coach / Admin</span>
        </div>
        <div class="card-body p-3 p-md-4">
          <form method="POST" action="?/createWorkout">
            <div class="row">
              <div class="col-md-6 mb-3">
                <label for="athleteId" class="form-label fw-semibold">Athlet zuweisen <span class="text-danger">*</span></label>
                {#if athletes && athletes.length > 0}
                  <select
                    class="form-select"
                    id="athleteId"
                    name="athleteId"
                    bind:value={coachAthleteId}
                    required
                  >
                    <option value="">-- Athlet auswählen --</option>
                    {#each athletes as athlete}
                      <option value={athlete.id}>{athlete.name} ({athlete.email})</option>
                    {/each}
                  </select>
                {:else}
                  <input
                    type="text"
                    class="form-control"
                    id="athleteId"
                    name="athleteId"
                    placeholder="z. B. 6ad72ceaefdac68d61369a7e"
                    bind:value={coachAthleteId}
                    required
                  />
                {/if}
                <div class="form-text">Weist die geplante Einheit direkt dem gewählten Athleten zu.</div>
              </div>

              <div class="col-md-6 mb-3">
                <label for="coachTitle" class="form-label fw-semibold">Titel der Einheit <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  id="coachTitle"
                  name="title"
                  placeholder="z. B. Intervalltraining oder GA1 Ausdauer"
                  required
                />
              </div>
            </div>

            <div class="mb-3">
              <label for="coachDescription" class="form-label fw-semibold">Beschreibung &amp; Vorgaben</label>
              <textarea
                class="form-control"
                id="coachDescription"
                name="description"
                rows="2"
                placeholder="z. B. 10 min Aufwärmen, 3x10 min Schwellenbereich, 10 min Auslaufen (Hinweis: Intervallstrukturen werden als Text erfasst)"
              ></textarea>
              <div class="form-text text-muted">
                Hinweis: Strukturierte Intervallblöcke werden im aktuellen Domänenmodell als Beschreibungstext abgebildet (siehe README).
              </div>
            </div>

            <div class="row">
              <div class="col-md-3 mb-3">
                <label for="sportType" class="form-label fw-semibold">Sportart <span class="text-danger">*</span></label>
                <select class="form-select" id="sportType" name="sportType" required>
                  <option value="RUN">RUN (Laufen)</option>
                  <option value="BIKE">BIKE (Rad)</option>
                  <option value="SWIM">SWIM (Schwimmen)</option>
                </select>
              </div>

              <div class="col-md-3 mb-3">
                <label for="coachDurationMinutes" class="form-label fw-semibold">Soll-Dauer (min) <span class="text-danger">*</span></label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  class="form-control"
                  id="coachDurationMinutes"
                  name="durationMinutes"
                  value="45"
                  required
                />
              </div>

              <div class="col-md-3 mb-3">
                <label for="distanceKm" class="form-label fw-semibold">Distanz (km) <span class="text-danger">*</span></label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  class="form-control"
                  id="distanceKm"
                  name="distanceKm"
                  placeholder="10.5"
                  required
                />
              </div>

              <div class="col-md-3 mb-3">
                <label for="coachScheduledDate" class="form-label fw-semibold">Geplantes Datum <span class="text-danger">*</span></label>
                <input
                  type="date"
                  class="form-control"
                  id="coachScheduledDate"
                  name="scheduledDate"
                  value={getTodayIso()}
                  required
                />
              </div>
            </div>

            <div class="mb-3">
              <label for="coachRaceId" class="form-label fw-semibold">Zielwettkampf / Race (optional)</label>
              <select class="form-select" id="coachRaceId" name="raceId">
                <option value="">-- Kein Zielwettkampf --</option>
                {#each coachSelectableRaces as race}
                  <option value={race.id}>{race.name} ({race.raceDate} · {race.distanceType})</option>
                {/each}
              </select>
            </div>

            <button type="submit" class="btn btn-primary px-4">
              Workout planen &amp; zuweisen
            </button>
          </form>
        </div>
      </div>
    </div>
  </div>

  <hr />
{/if}

{#if isAthlete || user}
  <div class="row">
    <div class="col-md-8 mb-4">
      <h2>Create My Workout</h2>

      <form method="POST" action="?/createMyWorkout">
        <div class="row">
          <div class="col-md-6 mb-3">
            <label for="myTitle" class="form-label">Titel</label>
            <input
              type="text"
              class="form-control"
              id="myTitle"
              name="title"
              placeholder="z. B. Lockere Ausdauerfahrt"
              required
            />
          </div>

          <div class="col-md-6 mb-3">
            <label for="myDescription" class="form-label">Beschreibung</label>
            <input
              type="text"
              class="form-control"
              id="myDescription"
              name="description"
              placeholder="z. B. GA1 Grundlagenausdauer"
            />
          </div>
        </div>

        <div class="row">
          <div class="col-md-3 mb-3">
            <label for="mySportType" class="form-label">Sportart</label>
            <select class="form-select" id="mySportType" name="sportType" required>
              <option value="RUN">RUN</option>
              <option value="BIKE">BIKE</option>
              <option value="SWIM">SWIM</option>
            </select>
          </div>

          <div class="col-md-3 mb-3">
            <label for="myDurationMinutes" class="form-label">Soll-Dauer (min)</label>
            <input
              type="number"
              min="1"
              step="1"
              class="form-control"
              id="myDurationMinutes"
              name="durationMinutes"
              placeholder="60"
              required
            />
          </div>

          <div class="col-md-3 mb-3">
            <label for="myDistanceKm" class="form-label">Distanz (km)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              class="form-control"
              id="myDistanceKm"
              name="distanceKm"
              placeholder="25.0"
            />
          </div>

          <div class="col-md-3 mb-3">
            <label for="myScheduledDate" class="form-label">Datum</label>
            <input
              type="date"
              class="form-control"
              id="myScheduledDate"
              name="scheduledDate"
              value={getTodayIso()}
              required
            />
          </div>
        </div>

        <div class="mb-3">
          <label for="myRaceId" class="form-label">Zielwettkampf (optional)</label>
          <select class="form-select" id="myRaceId" name="raceId">
            <option value="">-- Kein Zielwettkampf --</option>
            {#each races as race}
              <option value={race.id}>{race.name} ({race.raceDate} · {race.distanceType})</option>
            {/each}
          </select>
        </div>

        <button type="submit" class="btn btn-primary">Save My Workout</button>
      </form>
    </div>
  </div>

  <hr />
{/if}

<div class="row">
  <div class="col-12">
    <h2>All Workouts</h2>

    <div class="table-responsive">
      <table class="table table-striped table-hover mt-3 align-middle">
        <thead>
          <tr>
            <th>Titel / Sportart</th>
            <th>Datum &amp; Race</th>
            <th>Soll (km / min)</th>
            <th>Status &amp; Assigned</th>
            <th>Durchgeführte Einheit (Ist &amp; GPX)</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {#if workouts && workouts.length > 0}
            {#each workouts as workout}
              {@const completed = completedByWorkoutId?.[workout.id]}
              {@const raceLabel = resolveRaceLabel(workout.raceId)}
              <tr>
                <td>
                  <strong>{workout.title || workout.sportType}</strong>
                  {#if workout.description}
                    <br /><small class="text-muted">{workout.description}</small>
                  {/if}
                  <br />
                  <span class="badge bg-secondary mt-1">{workout.sportType}</span>
                  <small class="text-muted ms-1"><code>{workout.id}</code></small>
                </td>
                <td>
                  <span>{workout.scheduledDate || '-'}</span>
                  {#if raceLabel}
                    <br /><span class="badge bg-light text-dark border mt-1">🏁 {raceLabel}</span>
                  {/if}
                </td>
                <td>
                  {workout.distanceKm ?? 0} km
                  {#if workout.durationMinutes}
                    <br /><small class="text-muted">{workout.durationMinutes} min</small>
                  {/if}
                </td>
                <td>
                  {#if workout.workoutState === 'COMPLETED'}
                    <span class="badge bg-success">{workout.workoutState}</span>
                  {:else if workout.workoutState === 'ASSIGNED'}
                    <span class="badge bg-info text-dark">{workout.workoutState}</span>
                  {:else}
                    <span class="badge bg-warning text-dark">{workout.workoutState}</span>
                  {/if}
                  {#if workout.assignedTo}
                    <br /><small class="text-muted">{workout.assignedTo}</small>
                  {/if}
                </td>
                <td>
                  {#if completed}
                    <div class="small">
                      <span class="badge {statusBadgeClass(completed.status)} mb-1">
                        {completed.status}
                      </span>
                      <div>
                        Ist: <strong>{formatNum(completed.actualDistanceKm)} km</strong> ·
                        <strong>{formatNum(completed.actualDurationMinutes, 0)} min</strong>
                      </div>
                      {#if completed.elevationGainMeters != null || completed.averagePaceMinPerKm != null}
                        <div class="text-muted">
                          GPX: +{formatNum(completed.elevationGainMeters, 0)} m ·
                          Pace {formatNum(completed.averagePaceMinPerKm)} min/km
                        </div>
                      {/if}
                      <div>
                        RPE: <strong>{completed.rpe ?? '-'}</strong>/10 ·
                        Pain: <strong>{completed.painLevel ?? '-'}</strong>/10 ·
                        Mental: <strong>{completed.mentalScore ?? '-'}</strong>/5
                      </div>
                      {#if completed.feedbackComment}
                        <div class="text-muted fst-italic">«{completed.feedbackComment}»</div>
                      {/if}
                    </div>
                  {:else}
                    <span class="text-muted small">Noch nicht durchgeführt</span>
                  {/if}
                </td>
                <td>
                  <div class="d-flex flex-wrap gap-1">
                    {#if workout.workoutState === 'PLANNED'}
                      <form method="POST" action="?/assignToMe" style="display: inline;">
                        <input type="hidden" name="workoutId" value={workout.id} />
                        <button type="submit" class="btn btn-sm btn-outline-primary">Assign to me</button>
                      </form>
                    {:else if workout.workoutState === 'ASSIGNED' && workout.assignedTo === currentUserEmail}
                      <button
                        type="button"
                        class="btn btn-sm btn-success"
                        onclick={() => openCompleteModal(workout)}
                      >
                        Complete Workout
                      </button>
                    {/if}

                    {#if user}
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-secondary"
                        onclick={() => openGpxModal(workout)}
                      >
                        GPX Upload
                      </button>
                    {/if}

                    {#if canEditWorkout(workout)}
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-primary"
                        onclick={() => openEditWorkoutModal(workout)}
                      >
                        Bearbeiten
                      </button>
                    {/if}

                    {#if canDeleteWorkout(workout)}
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-danger"
                        onclick={() => openDeleteWorkoutModal(workout)}
                      >
                        Löschen
                      </button>
                    {/if}

                    {#if completed}
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-info"
                        onclick={() => openEditCompletedModal(workout, completed)}
                      >
                        Feedback bearbeiten
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-danger"
                        onclick={() => openDeleteCompletedModal(workout, completed)}
                      >
                        Ist löschen
                      </button>
                    {/if}
                  </div>
                </td>
              </tr>
            {/each}
          {:else}
            <tr>
              <td colspan="6" class="text-muted">Keine Workouts vorhanden oder Backend nicht verbunden.</td>
            </tr>
          {/if}
        </tbody>
      </table>
    </div>

    {#if nrOfPages > 0}
      <nav aria-label="Page navigation">
        <ul class="pagination">
          {#each Array(nrOfPages) as _, i}
            <li class="page-item" class:active={currentPage === i + 1}>
              <a class="page-link" href="/workouts?pageNumber={i + 1}">{i + 1}</a>
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
  </div>
</div>

{#if activeWorkoutToComplete}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">
            Workout abschliessen – {activeWorkoutToComplete.title || activeWorkoutToComplete.sportType}
          </h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeCompleteModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/completeMyWorkout"
          use:enhance={() => {
            completeError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeCompleteModal();
              } else if (result.type === 'failure') {
                completeError = result.data?.message || 'Abschliessen fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if completeError}
              <div class="alert alert-danger py-2" role="alert">{completeError}</div>
            {/if}

            <input type="hidden" name="workoutId" value={activeWorkoutToComplete.id} />

            <div class="mb-3">
              <label for="rpeInput" class="form-label">RPE (Pflichtfeld, 1–10)</label>
              <input
                type="number"
                id="rpeInput"
                name="rpe"
                class="form-control"
                min="1"
                max="10"
                step="1"
                bind:value={rpe}
                required
              />
              <div class="form-text">1 = sehr leicht, 10 = maximale Belastung</div>
            </div>

            <div class="mb-3">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <label for="painLevelInput" class="form-label mb-0">Pain Level (Pflichtfeld, 0–10): <span class="badge bg-secondary">{painLevel}</span></label>
              </div>
              <input
                type="range"
                id="painLevelInput"
                name="painLevel"
                class="form-range"
                min="0"
                max="10"
                step="1"
                bind:value={painLevel}
                required
              />
              <div class="d-flex justify-content-between text-muted small">
                <span>0 (Kein Schmerz)</span>
                <span>5 (Mässig)</span>
                <span>10 (Sehr stark)</span>
              </div>
            </div>

            <div class="mb-3">
              <label for="mentalScoreInput" class="form-label">Mental Score (Pflichtfeld, 1–5): <span class="badge bg-primary">{mentalScore}</span></label>
              <select
                id="mentalScoreInput"
                name="mentalScore"
                class="form-select"
                bind:value={mentalScore}
                required
              >
                <option value={1}>1 - Sehr erschöpft / demotiviert</option>
                <option value={2}>2 - Eher erschöpft</option>
                <option value={3}>3 - Neutral / Ausgeglichen</option>
                <option value={4}>4 - Gut / Motiviert</option>
                <option value={5}>5 - Sehr stark / Top motiviert</option>
              </select>
              <div class="form-text">Mentale Verfassung und Motivation bei Durchführung (1–5)</div>
            </div>

            <div class="mb-3">
              <label for="feedbackCommentInput" class="form-label">Feedback-Kommentar (optional)</label>
              <textarea
                id="feedbackCommentInput"
                name="feedbackComment"
                class="form-control"
                rows="3"
                placeholder="Wie hat sich das Training angefühlt?"
                bind:value={feedbackComment}
              ></textarea>
            </div>

            {#if !isFeedbackValid}
              <div class="alert alert-warning py-2" role="alert">
                Bitte gib gültige Werte für RPE (1–10), Pain Level (0–10) und Mental Score (1–5) ein.
              </div>
            {/if}
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeCompleteModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-success" disabled={!isFeedbackValid}>
              Abschliessen &amp; Feedback senden
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if activeWorkoutForGpx}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">
            GPX hochladen – {activeWorkoutForGpx.title || activeWorkoutForGpx.sportType}
          </h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeGpxModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/uploadGpx"
          enctype="multipart/form-data"
          use:enhance={() => {
            gpxError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeGpxModal();
              } else if (result.type === 'failure') {
                gpxError = result.data?.message || 'GPX-Upload fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if gpxError}
              <div class="alert alert-danger py-2" role="alert">{gpxError}</div>
            {/if}

            <input type="hidden" name="workoutId" value={activeWorkoutForGpx.id} />

            <div class="mb-3">
              <label for="gpxFileInput" class="form-label">GPX-Datei (.gpx, Pflichtfeld)</label>
              <input
                type="file"
                id="gpxFileInput"
                name="file"
                accept=".gpx,application/gpx+xml,application/xml,text/xml"
                class="form-control"
                onchange={handleGpxFileChange}
                required
              />
            </div>

            <div class="row">
              <div class="col-md-4 mb-3">
                <label for="gpxRpeInput" class="form-label">RPE (1–10)</label>
                <input
                  type="number"
                  id="gpxRpeInput"
                  name="rpe"
                  class="form-control"
                  min="1"
                  max="10"
                  step="1"
                  bind:value={gpxRpe}
                  placeholder="z. B. 6"
                />
              </div>

              <div class="col-md-4 mb-3">
                <label for="gpxPainInput" class="form-label">Pain (0–10)</label>
                <input
                  type="number"
                  id="gpxPainInput"
                  name="painLevel"
                  class="form-control"
                  min="0"
                  max="10"
                  step="1"
                  bind:value={gpxPainLevel}
                  placeholder="0–10"
                />
              </div>

              <div class="col-md-4 mb-3">
                <label for="gpxMentalInput" class="form-label">Mental Score (1–5)</label>
                <select
                  id="gpxMentalInput"
                  name="mentalScore"
                  class="form-select"
                  bind:value={gpxMentalScore}
                >
                  <option value="">-- Optional --</option>
                  <option value="1">1 - Erschöpft</option>
                  <option value="2">2 - Eher matt</option>
                  <option value="3">3 - Ausgeglichen</option>
                  <option value="4">4 - Motiviert</option>
                  <option value="5">5 - Top Form</option>
                </select>
              </div>
            </div>

            <div class="mb-3">
              <label for="gpxCommentInput" class="form-label">Kommentar (optional)</label>
              <textarea
                id="gpxCommentInput"
                name="feedbackComment"
                class="form-control"
                rows="2"
                bind:value={gpxComment}
              ></textarea>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeGpxModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-primary" disabled={!gpxFile}>
              GPX analysieren &amp; speichern
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if editingWorkout}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Geplante Einheit bearbeiten</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeEditWorkoutModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/updateWorkout"
          use:enhance={() => {
            editWorkoutError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeEditWorkoutModal();
              } else if (result.type === 'failure') {
                editWorkoutError = result.data?.message || 'Aktualisierung fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if editWorkoutError}
              <div class="alert alert-danger py-2" role="alert">{editWorkoutError}</div>
            {/if}

            <input type="hidden" name="workoutId" value={editingWorkout.id} />

            <div class="mb-3">
              <label for="editWorkoutTitle" class="form-label">Titel</label>
              <input
                type="text"
                id="editWorkoutTitle"
                name="title"
                class="form-control"
                bind:value={editTitle}
                required
              />
            </div>

            <div class="mb-3">
              <label for="editWorkoutDescription" class="form-label">Beschreibung</label>
              <input
                type="text"
                id="editWorkoutDescription"
                name="description"
                class="form-control"
                bind:value={editDescription}
              />
            </div>

            <div class="row">
              <div class="col-md-6 mb-3">
                <label for="editWorkoutSportType" class="form-label">Sportart</label>
                <select
                  id="editWorkoutSportType"
                  name="sportType"
                  class="form-select"
                  bind:value={editSportType}
                  required
                >
                  <option value="RUN">RUN</option>
                  <option value="BIKE">BIKE</option>
                  <option value="SWIM">SWIM</option>
                </select>
              </div>

              <div class="col-md-6 mb-3">
                <label for="editWorkoutDate" class="form-label">Datum</label>
                <input
                  type="date"
                  id="editWorkoutDate"
                  name="scheduledDate"
                  class="form-control"
                  bind:value={editScheduledDate}
                  required
                />
              </div>
            </div>

            <div class="row">
              <div class="col-md-6 mb-3">
                <label for="editWorkoutDuration" class="form-label">Soll-Dauer (min)</label>
                <input
                  type="number"
                  id="editWorkoutDuration"
                  name="durationMinutes"
                  class="form-control"
                  min="1"
                  step="1"
                  bind:value={editDurationMinutes}
                  required
                />
              </div>

              <div class="col-md-6 mb-3">
                <label for="editWorkoutDistance" class="form-label">Distanz (km)</label>
                <input
                  type="number"
                  id="editWorkoutDistance"
                  name="distanceKm"
                  class="form-control"
                  min="0"
                  step="0.1"
                  bind:value={editDistanceKm}
                  required
                />
              </div>
            </div>

            <div class="mb-3">
              <label for="editWorkoutRace" class="form-label">Zielwettkampf (optional)</label>
              <select
                id="editWorkoutRace"
                name="raceId"
                class="form-select"
                bind:value={editRaceId}
              >
                <option value="">-- Kein Zielwettkampf --</option>
                {#each editWorkoutSelectableRaces as race}
                  <option value={race.id}>{race.name} ({race.raceDate} · {race.distanceType})</option>
                {/each}
              </select>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeEditWorkoutModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-primary">Änderungen speichern</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if deletingWorkout}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Geplante Einheit löschen</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeDeleteWorkoutModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/deleteWorkout"
          use:enhance={() => {
            deleteWorkoutError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeDeleteWorkoutModal();
              } else if (result.type === 'failure') {
                deleteWorkoutError = result.data?.message || 'Löschen fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if deleteWorkoutError}
              <div class="alert alert-danger py-2" role="alert">{deleteWorkoutError}</div>
            {/if}

            <input type="hidden" name="workoutId" value={deletingWorkout.id} />
            <p class="mb-0">
              Möchtest du die geplante Einheit <strong>{deletingWorkout.title || deletingWorkout.sportType}</strong> wirklich löschen?
            </p>
            <p class="text-muted small mt-2 mb-0">
              Hinweis: Eine zugehörige durchgeführte Einheit wird dabei ebenfalls entfernt.
            </p>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeDeleteWorkoutModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-danger">Endgültig löschen</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if editingCompleted}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Feedback &amp; Ist-Daten bearbeiten – {editCompletedWorkoutTitle}</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeEditCompletedModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/updateCompletedWorkout"
          use:enhance={() => {
            editCompletedError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeEditCompletedModal();
              } else if (result.type === 'failure') {
                editCompletedError = result.data?.message || 'Aktualisierung fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if editCompletedError}
              <div class="alert alert-danger py-2" role="alert">{editCompletedError}</div>
            {/if}

            <input type="hidden" name="completedId" value={editingCompleted.id} />

            <div class="row">
              <div class="col-md-4 mb-3">
                <label for="editCompRpe" class="form-label">RPE (1–10)</label>
                <input
                  type="number"
                  id="editCompRpe"
                  name="rpe"
                  class="form-control"
                  min="1"
                  max="10"
                  step="1"
                  bind:value={editCompRpe}
                />
              </div>

              <div class="col-md-4 mb-3">
                <label for="editCompPain" class="form-label">Pain Level (0–10)</label>
                <input
                  type="number"
                  id="editCompPain"
                  name="painLevel"
                  class="form-control"
                  min="0"
                  max="10"
                  step="1"
                  bind:value={editCompPain}
                />
              </div>

              <div class="col-md-4 mb-3">
                <label for="editCompMental" class="form-label">Mental Score (1–5)</label>
                <input
                  type="number"
                  id="editCompMental"
                  name="mentalScore"
                  class="form-control"
                  min="1"
                  max="5"
                  step="1"
                  bind:value={editCompMental}
                />
              </div>
            </div>

            <div class="row">
              <div class="col-md-6 mb-3">
                <label for="editCompDuration" class="form-label">Ist-Dauer (min)</label>
                <input
                  type="number"
                  id="editCompDuration"
                  name="actualDurationMinutes"
                  class="form-control"
                  min="0"
                  step="0.1"
                  bind:value={editCompDuration}
                />
              </div>

              <div class="col-md-6 mb-3">
                <label for="editCompDistance" class="form-label">Ist-Distanz (km)</label>
                <input
                  type="number"
                  id="editCompDistance"
                  name="actualDistanceKm"
                  class="form-control"
                  min="0"
                  step="0.1"
                  bind:value={editCompDistance}
                />
              </div>
            </div>

            {#if isCoach}
              <div class="mb-3">
                <label for="editCompStatus" class="form-label">Status (Coach/Admin)</label>
                <select
                  id="editCompStatus"
                  name="status"
                  class="form-select"
                  bind:value={editCompStatus}
                >
                  {#each allowedCompletedStatuses as st}
                    <option value={st}>{st}</option>
                  {/each}
                </select>
                <div class="form-text">Status kann nur vorwärts geändert werden.</div>
              </div>
            {/if}

            <div class="mb-3">
              <label for="editCompComment" class="form-label">Kommentar</label>
              <textarea
                id="editCompComment"
                name="feedbackComment"
                class="form-control"
                rows="3"
                maxlength="2000"
                bind:value={editCompComment}
              ></textarea>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeEditCompletedModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-primary">Feedback speichern</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if deletingCompleted}
  <div
    class="modal fade show d-block"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    style="background-color: rgba(0, 0, 0, 0.5);"
  >
    <div class="modal-dialog" role="document">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Durchgeführte Einheit löschen</h5>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            onclick={closeDeleteCompletedModal}
          ></button>
        </div>

        <form
          method="POST"
          action="?/deleteCompletedWorkout"
          use:enhance={() => {
            deleteCompletedError = '';
            return async ({ result, update }) => {
              await update();
              if (result.type === 'success') {
                closeDeleteCompletedModal();
              } else if (result.type === 'failure') {
                deleteCompletedError = result.data?.message || 'Löschen fehlgeschlagen.';
              }
            };
          }}
        >
          <div class="modal-body">
            {#if deleteCompletedError}
              <div class="alert alert-danger py-2" role="alert">{deleteCompletedError}</div>
            {/if}

            <input type="hidden" name="completedId" value={deletingCompleted.id} />
            <p class="mb-0">
              Möchtest du die durchgeführte Einheit für <strong>{deletingCompletedTitle}</strong> wirklich löschen?
            </p>
            <p class="text-muted small mt-2 mb-0">
              Die geplante Einheit bleibt erhalten und wird wieder auf offen gesetzt.
            </p>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeDeleteCompletedModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-danger">Ist-Einheit löschen</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}