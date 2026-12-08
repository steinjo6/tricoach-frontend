<script>
  import { enhance } from '$app/forms';

  let { data, form } = $props();
  let { user, workouts, nrOfPages, currentPage, isCoach, isAthlete } = $derived(data);
  let currentUserEmail = $derived(user?.email || user?.name);

  let activeWorkoutToComplete = $state(null);
  let rpe = $state(5);
  let painLevel = $state(0);
  let feedbackComment = $state('');

  let activeWorkoutForGpx = $state(null);
  let gpxFile = $state(null);
  let gpxRpe = $state('');
  let gpxPainLevel = $state('');
  let gpxComment = $state('');

  function openCompleteModal(workout) {
    activeWorkoutToComplete = workout;
    rpe = 5;
    painLevel = 0;
    feedbackComment = '';
  }

  function closeCompleteModal() {
    activeWorkoutToComplete = null;
  }

  function openGpxModal(workout) {
    activeWorkoutForGpx = workout;
    gpxFile = null;
    gpxRpe = '';
    gpxPainLevel = '';
    gpxComment = '';
  }

  function closeGpxModal() {
    activeWorkoutForGpx = null;
  }

  function handleGpxFileChange(event) {
    const files = event.currentTarget.files;
    gpxFile = files && files.length > 0 ? files[0] : null;
  }

  let isFeedbackValid = $derived(
    Number.isInteger(Number(rpe)) &&
      Number(rpe) >= 1 &&
      Number(rpe) <= 10 &&
      Number.isInteger(Number(painLevel)) &&
      Number(painLevel) >= 0 &&
      Number(painLevel) <= 10
  );
</script>

{#if form?.success}
  <div class="alert alert-success" role="alert">
    Aktion erfolgreich ausgeführt!
  </div>
{:else if form?.message}
  <div class="alert alert-danger" role="alert">
    {form.message}
  </div>
{/if}

{#if isCoach}
  <div class="row">
    <div class="col-md-6 mb-4">
      <h2>Create Workout (Coach)</h2>

      <form method="POST" action="?/createWorkout">
        <div class="mb-3">
          <label for="athleteId" class="form-label">Athlete ID</label>
          <input
            type="text"
            class="form-control"
            id="athleteId"
            name="athleteId"
            placeholder="z. B. 6ad72ceaefdac68d61369a7e"
            required
          />
        </div>

        <div class="mb-3">
          <label for="sportType" class="form-label">Sportart</label>
          <select class="form-select" id="sportType" name="sportType" required>
            <option value="RUN">RUN</option>
            <option value="BIKE">BIKE</option>
            <option value="SWIM">SWIM</option>
          </select>
        </div>

        <div class="mb-3">
          <label for="distanceKm" class="form-label">Distanz (km)</label>
          <input
            type="number"
            step="0.1"
            class="form-control"
            id="distanceKm"
            name="distanceKm"
            placeholder="10.5"
            required
          />
        </div>

        <button type="submit" class="btn btn-primary">Create Workout</button>
      </form>
    </div>
  </div>

  <hr />
{/if}

{#if isAthlete || user}
  <div class="row">
    <div class="col-md-6 mb-4">
      <h2>Create My Workout</h2>

      <form method="POST" action="?/createMyWorkout">
        <div class="mb-3">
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

        <div class="mb-3">
          <label for="myDescription" class="form-label">Beschreibung</label>
          <input
            type="text"
            class="form-control"
            id="myDescription"
            name="description"
            placeholder="z. B. GA1 Grundlagenausdauer"
          />
        </div>

        <div class="mb-3">
          <label for="mySportType" class="form-label">Sportart</label>
          <select class="form-select" id="mySportType" name="sportType" required>
            <option value="RUN">RUN</option>
            <option value="BIKE">BIKE</option>
            <option value="SWIM">SWIM</option>
          </select>
        </div>

        <div class="row">
          <div class="col-md-6 mb-3">
            <label for="myDurationMinutes" class="form-label">Dauer (Minuten)</label>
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

          <div class="col-md-6 mb-3">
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

    <table class="table table-striped table-hover mt-3 align-middle">
      <thead>
        <tr>
          <th>ID</th>
          <th>Titel / Sportart</th>
          <th>Distanz &amp; Dauer</th>
          <th>Assigned To</th>
          <th>Status</th>
          <th>Feedback</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {#if workouts && workouts.length > 0}
          {#each workouts as workout}
            <tr>
              <td><code>{workout.id}</code></td>
              <td>
                <strong>{workout.title || workout.sportType}</strong><br />
                <span class="badge bg-secondary">{workout.sportType}</span>
              </td>
              <td>
                {workout.distanceKm ?? 0} km
                {#if workout.durationMinutes}
                  <br /><small class="text-muted">{workout.durationMinutes} min</small>
                {/if}
              </td>
              <td>{workout.assignedTo || '-'}</td>
              <td>
                {#if workout.workoutState === 'COMPLETED'}
                  <span class="badge bg-success">{workout.workoutState}</span>
                {:else if workout.workoutState === 'ASSIGNED'}
                  <span class="badge bg-info text-dark">{workout.workoutState}</span>
                {:else}
                  <span class="badge bg-warning text-dark">{workout.workoutState}</span>
                {/if}
              </td>
              <td>
                {#if workout.rpe != null || workout.painLevel != null}
                  <small>
                    RPE: <strong>{workout.rpe ?? '-'}</strong>/10<br />
                    Pain: <strong>{workout.painLevel ?? '-'}</strong>/10
                  </small>
                {:else}
                  <span class="text-muted">-</span>
                {/if}
              </td>
              <td>
                <div class="d-flex flex-wrap gap-1">
                  {#if workout.workoutState === 'PLANNED'}
                    <form method="POST" action="?/assignToMe" style="display: inline;">
                      <input type="hidden" name="workoutId" value={workout.id} />
                      <button type="submit" class="btn btn-sm btn-outline-primary">Assign to me</button>
                    </form>
                  {:else if workout.workoutState === 'ASSIGNED'}
                    <span class="badge bg-info text-dark align-self-center">Assigned</span>
                    {#if workout.assignedTo === currentUserEmail}
                      <button
                        type="button"
                        class="btn btn-sm btn-success"
                        onclick={() => openCompleteModal(workout)}
                      >
                        Complete Workout
                      </button>
                    {/if}
                  {:else if workout.workoutState === 'COMPLETED'}
                    <span class="badge bg-success align-self-center">Done</span>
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
                </div>
              </td>
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan="7" class="text-muted">Keine Workouts vorhanden oder Backend nicht verbunden.</td>
          </tr>
        {/if}
      </tbody>
    </table>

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
            return async ({ update }) => {
              await update();
              activeWorkoutToComplete = null;
            };
          }}
        >
          <div class="modal-body">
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
              <label for="painLevelInput" class="form-label">Pain Level (Pflichtfeld, 0–10)</label>
              <input
                type="number"
                id="painLevelInput"
                name="painLevel"
                class="form-control"
                min="0"
                max="10"
                step="1"
                bind:value={painLevel}
                required
              />
              <div class="form-text">0 = keine Schmerzen, 10 = starke Schmerzen</div>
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
                Bitte gib gültige Ganzzahlen für RPE (1–10) und Pain Level (0–10) ein.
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
            return async ({ update }) => {
              await update();
              activeWorkoutForGpx = null;
            };
          }}
        >
          <div class="modal-body">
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
              <div class="col-md-6 mb-3">
                <label for="gpxRpeInput" class="form-label">RPE (optional, 1–10)</label>
                <input
                  type="number"
                  id="gpxRpeInput"
                  name="rpe"
                  class="form-control"
                  min="1"
                  max="10"
                  step="1"
                  bind:value={gpxRpe}
                />
              </div>

              <div class="col-md-6 mb-3">
                <label for="gpxPainInput" class="form-label">Pain Level (optional, 0–10)</label>
                <input
                  type="number"
                  id="gpxPainInput"
                  name="painLevel"
                  class="form-control"
                  min="0"
                  max="10"
                  step="1"
                  bind:value={gpxPainLevel}
                />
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