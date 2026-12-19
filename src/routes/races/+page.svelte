<script>
  import { enhance } from '$app/forms';
  import { guardedEnhance } from '#lib/form-submit.js';

  let { data, form } = $props();
  let { races, athletes, nrOfPages, currentPage, athleteFilter, isCoach, loadError } = $derived(data);

  const DISTANCE_LABELS = {
    SPRINT: 'Sprint',
    OLYMPIC: 'Olympic',
    HALF: 'Half (70.3)',
    FULL: 'Full (Ironman)'
  };

  let showCreateModal = $state(false);
  let createName = $state('');
  let createRaceDate = $state('');
  let createDistanceType = $state('OLYMPIC');
  let createAthleteId = $state('');
  let createError = $state('');

  let editingRace = $state(null);
  let editName = $state('');
  let editRaceDate = $state('');
  let editDistanceType = $state('OLYMPIC');
  let editAthleteId = $state('');
  let editError = $state('');

  let deletingRace = $state(null);
  let deleteError = $state('');

  function getTomorrowIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }

  function getCountdownInfo(raceDateStr) {
    if (!raceDateStr) return { text: '-', badgeClass: 'bg-secondary' };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = raceDateStr.split('-').map(Number);
    if (!y || !m || !d) return { text: raceDateStr, badgeClass: 'bg-secondary' };
    const target = new Date(y, m - 1, d);
    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays > 1) return { text: `noch ${diffDays} Tage`, badgeClass: 'bg-primary' };
    if (diffDays === 1) return { text: 'Morgen (1 Tag)', badgeClass: 'bg-warning text-dark' };
    if (diffDays === 0) return { text: 'Heute!', badgeClass: 'bg-success' };
    return { text: `vor ${Math.abs(diffDays)} Tag(en)`, badgeClass: 'bg-secondary' };
  }

  function resolveAthleteLabel(athleteId) {
    if (!athleteId) return '-';
    const match = athletes?.find((a) => a.id === athleteId);
    return match ? `${match.name} (${match.email})` : athleteId;
  }

  function openCreateModal() {
    createName = '';
    createRaceDate = getTomorrowIso();
    createDistanceType = 'OLYMPIC';
    createAthleteId = athletes?.[0]?.id || '';
    createError = '';
    showCreateModal = true;
  }

  function closeCreateModal() {
    showCreateModal = false;
    createError = '';
  }

  function openEditModal(race) {
    editingRace = race;
    editName = race.name || '';
    editRaceDate = race.raceDate || '';
    editDistanceType = race.distanceType || 'OLYMPIC';
    editAthleteId = race.athleteId || '';
    editError = '';
  }

  function closeEditModal() {
    editingRace = null;
    editError = '';
  }

  function openDeleteModal(race) {
    deletingRace = race;
    deleteError = '';
  }

  function closeDeleteModal() {
    deletingRace = null;
    deleteError = '';
  }

  function guardedResult(handler, beforeSubmit) {
    return guardedEnhance(async ({ result, update }) => {
      await update();
      await handler(result);
    }, beforeSubmit);
  }
</script>

<div class="py-3">
  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
    <div>
      <h1 class="h2 mb-1">Zielwettkämpfe (Races)</h1>
      <p class="text-muted mb-0">
        Verwalte Wettkämpfe, Distanzen und behalte den Countdown im Blick.
      </p>
    </div>

    <button type="button" class="btn btn-primary" onclick={openCreateModal}>
      + Neuer Zielwettkampf
    </button>
  </div>

  {#if loadError}
    <div class="alert alert-warning" role="alert">{loadError}</div>
  {/if}

  {#if form?.success && form?.message}
    <div class="alert alert-success" role="alert">{form.message}</div>
  {:else if form?.message && !showCreateModal && !editingRace && !deletingRace}
    <div class="alert alert-danger" role="alert">{form.message}</div>
  {/if}

  {#if isCoach && athletes && athletes.length > 0}
    <form method="GET" class="row g-2 align-items-end mb-3">
      <div class="col-sm-6 col-md-4">
        <label for="athleteFilter" class="form-label mb-1">Nach Athlet filtern</label>
        <select id="athleteFilter" name="athleteId" class="form-select" value={athleteFilter}>
          <option value="">Alle Athleten</option>
          {#each athletes as athlete}
            <option value={athlete.id}>{athlete.name} ({athlete.email})</option>
          {/each}
        </select>
      </div>
      <div class="col-auto">
        <button type="submit" class="btn btn-outline-primary">Filtern</button>
        {#if athleteFilter}
          <a href="/races" class="btn btn-outline-secondary ms-1">Zurücksetzen</a>
        {/if}
      </div>
    </form>
  {/if}

  {#if races && races.length > 0}
    <div class="row g-3 mb-4">
      {#each races as race}
        {@const countdown = getCountdownInfo(race.raceDate)}
        <div class="col-md-6 col-lg-4">
          <div class="card h-100 shadow-sm">
            <div class="card-body d-flex flex-column">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <span class="badge bg-info text-dark">
                  {DISTANCE_LABELS[race.distanceType] || race.distanceType}
                </span>
                <span class="badge {countdown.badgeClass}">{countdown.text}</span>
              </div>

              <h2 class="h5 card-title mb-1">{race.name}</h2>
              <p class="text-muted small mb-2">
                Datum: <strong>{race.raceDate}</strong>
              </p>

              {#if isCoach}
                <p class="text-muted small mb-3">
                  Athlet: {resolveAthleteLabel(race.athleteId)}
                </p>
              {/if}

              <div class="mt-auto d-flex gap-2 pt-2 border-top">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-primary"
                  onclick={() => openEditModal(race)}
                >
                  Bearbeiten
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-outline-danger"
                  onclick={() => openDeleteModal(race)}
                >
                  Löschen
                </button>
              </div>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {:else if !loadError}
    <div class="alert alert-light border text-muted" role="status">
      Noch keine Zielwettkämpfe erfasst. Lege über «+ Neuer Zielwettkampf» dein nächstes Ziel an.
    </div>
  {/if}

  {#if nrOfPages > 1}
    <nav aria-label="Races pagination">
      <ul class="pagination">
        {#each Array(nrOfPages) as _, i}
          {@const pageNum = i + 1}
          {@const query = athleteFilter
            ? `pageNumber=${pageNum}&athleteId=${encodeURIComponent(athleteFilter)}`
            : `pageNumber=${pageNum}`}
          <li class="page-item" class:active={currentPage === pageNum}>
            <a class="page-link" href="/races?{query}">{pageNum}</a>
          </li>
        {/each}
      </ul>
    </nav>
  {/if}
</div>

{#if showCreateModal}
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
          <h5 class="modal-title">Neuen Zielwettkampf anlegen</h5>
          <button type="button" class="btn-close" aria-label="Close" onclick={closeCreateModal}></button>
        </div>

        <form
          method="POST"
          action="?/createRace"
          use:enhance={guardedResult((result) => {
            if (result.type === 'success') {
              closeCreateModal();
            } else if (result.type === 'failure') {
              createError = result.data?.message || 'Speichern fehlgeschlagen.';
            }
          }, () => (createError = ''))}
        >
          <div class="modal-body">
            {#if createError}
              <div class="alert alert-danger py-2" role="alert">{createError}</div>
            {/if}

            <div class="mb-3">
              <label for="createRaceName" class="form-label">Name</label>
              <input
                type="text"
                id="createRaceName"
                name="name"
                class="form-control"
                placeholder="z. B. Zürich Triathlon 2027"
                maxlength="200"
                bind:value={createName}
                required
              />
            </div>

            <div class="mb-3">
              <label for="createRaceDate" class="form-label">Wettkampfdatum</label>
              <input
                type="date"
                id="createRaceDate"
                name="raceDate"
                class="form-control"
                min={getTomorrowIso()}
                bind:value={createRaceDate}
                required
              />
              <div class="form-text">Muss bei der Neuanlage in der Zukunft liegen.</div>
            </div>

            <div class="mb-3">
              <label for="createDistanceType" class="form-label">Distanztyp</label>
              <select
                id="createDistanceType"
                name="distanceType"
                class="form-select"
                bind:value={createDistanceType}
                required
              >
                <option value="SPRINT">SPRINT</option>
                <option value="OLYMPIC">OLYMPIC</option>
                <option value="HALF">HALF (70.3)</option>
                <option value="FULL">FULL (Ironman)</option>
              </select>
            </div>

            {#if isCoach}
              <div class="mb-3">
                <label for="createRaceAthlete" class="form-label">Athlet</label>
                {#if athletes && athletes.length > 0}
                  <select
                    id="createRaceAthlete"
                    name="athleteId"
                    class="form-select"
                    bind:value={createAthleteId}
                    required
                  >
                    <option value="">-- Athlet wählen --</option>
                    {#each athletes as athlete}
                      <option value={athlete.id}>{athlete.name} ({athlete.email})</option>
                    {/each}
                  </select>
                {:else}
                  <input
                    type="text"
                    id="createRaceAthlete"
                    name="athleteId"
                    class="form-control"
                    placeholder="Athlete ID"
                    bind:value={createAthleteId}
                    required
                  />
                {/if}
              </div>
            {/if}
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeCreateModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-primary" data-loading-text="Wird gespeichert...">Zielwettkampf speichern</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if editingRace}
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
          <h5 class="modal-title">Zielwettkampf bearbeiten</h5>
          <button type="button" class="btn-close" aria-label="Close" onclick={closeEditModal}></button>
        </div>

        <form
          method="POST"
          action="?/updateRace"
          use:enhance={guardedResult((result) => {
            if (result.type === 'success') {
              closeEditModal();
            } else if (result.type === 'failure') {
              editError = result.data?.message || 'Aktualisierung fehlgeschlagen.';
            }
          }, () => (editError = ''))}
        >
          <div class="modal-body">
            {#if editError}
              <div class="alert alert-danger py-2" role="alert">{editError}</div>
            {/if}

            <input type="hidden" name="raceId" value={editingRace.id} />

            <div class="mb-3">
              <label for="editRaceName" class="form-label">Name</label>
              <input
                type="text"
                id="editRaceName"
                name="name"
                class="form-control"
                maxlength="200"
                bind:value={editName}
                required
              />
            </div>

            <div class="mb-3">
              <label for="editRaceDate" class="form-label">Wettkampfdatum</label>
              <input
                type="date"
                id="editRaceDate"
                name="raceDate"
                class="form-control"
                bind:value={editRaceDate}
                required
              />
            </div>

            <div class="mb-3">
              <label for="editDistanceType" class="form-label">Distanztyp</label>
              <select
                id="editDistanceType"
                name="distanceType"
                class="form-select"
                bind:value={editDistanceType}
                required
              >
                <option value="SPRINT">SPRINT</option>
                <option value="OLYMPIC">OLYMPIC</option>
                <option value="HALF">HALF (70.3)</option>
                <option value="FULL">FULL (Ironman)</option>
              </select>
            </div>

            {#if isCoach}
              <div class="mb-3">
                <label for="editRaceAthlete" class="form-label">Athlet</label>
                {#if athletes && athletes.length > 0}
                  <select
                    id="editRaceAthlete"
                    name="athleteId"
                    class="form-select"
                    bind:value={editAthleteId}
                  >
                    {#each athletes as athlete}
                      <option value={athlete.id}>{athlete.name} ({athlete.email})</option>
                    {/each}
                  </select>
                {:else}
                  <input
                    type="text"
                    id="editRaceAthlete"
                    name="athleteId"
                    class="form-control"
                    bind:value={editAthleteId}
                  />
                {/if}
              </div>
            {/if}
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeEditModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-primary" data-loading-text="Wird gespeichert...">Änderungen speichern</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

{#if deletingRace}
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
          <h5 class="modal-title">Zielwettkampf löschen</h5>
          <button type="button" class="btn-close" aria-label="Close" onclick={closeDeleteModal}></button>
        </div>

        <form
          method="POST"
          action="?/deleteRace"
          use:enhance={guardedResult((result) => {
            if (result.type === 'success') {
              closeDeleteModal();
            } else if (result.type === 'failure') {
              deleteError = result.data?.message || 'Löschen fehlgeschlagen.';
            }
          }, () => (deleteError = ''))}
        >
          <div class="modal-body">
            {#if deleteError}
              <div class="alert alert-danger py-2" role="alert">{deleteError}</div>
            {/if}

            <input type="hidden" name="raceId" value={deletingRace.id} />
            <p class="mb-0">
              Möchtest du den Zielwettkampf <strong>{deletingRace.name}</strong> ({deletingRace.raceDate}) wirklich löschen?
            </p>
            <p class="text-muted small mt-2 mb-0">
              Hinweis: Verknüpfte Einheiten blockieren das Löschen (HTTP 409).
            </p>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" onclick={closeDeleteModal}>
              Abbrechen
            </button>
            <button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Endgültig löschen</button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}
