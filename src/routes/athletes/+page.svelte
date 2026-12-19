<script>
  import { enhance } from '$app/forms';
  import { guardedEnhance } from '#lib/form-submit.js';

  let { data, form } = $props();
  let { athletes, nrOfPages, currentPage, isCoach, loadError } = $derived(data);

  function guardedResult(handler, beforeSubmit) {
    return guardedEnhance(async ({ result, update }) => {
      await update();
      await handler(result);
    }, beforeSubmit);
  }

  let editingAthlete = $state(null);
  let editName = $state('');
  let editEmail = $state('');
  let editError = $state('');

  let deletingAthlete = $state(null);
  let deleteError = $state('');

  function openEditModal(athlete) {
    editingAthlete = athlete;
    editName = athlete.name || '';
    editEmail = athlete.email || '';
    editError = '';
  }

  function closeEditModal() {
    editingAthlete = null;
    editError = '';
  }

  function openDeleteModal(athlete) {
    deletingAthlete = athlete;
    deleteError = '';
  }

  function closeDeleteModal() {
    deletingAthlete = null;
    deleteError = '';
  }
</script>

<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
  <div>
    <h1 class="h2 mb-1">Meine Athleten</h1>
    <p class="text-muted mb-0">Hier erscheinen nur Athleten mit aktiver Coaching-Verbindung.</p>
  </div>
  <a href="/coaching" class="btn btn-outline-primary">Coaching-Anfragen verwalten</a>
</div>

{#if loadError}
  <div class="alert alert-warning d-flex justify-content-between align-items-center gap-2" role="alert">
    <span>{loadError}</span>
    <a class="btn btn-sm btn-outline-warning" href={`/athletes?pageNumber=${currentPage}`}>Erneut laden</a>
  </div>
{/if}

{#if form?.success && form?.message}
  <div class="alert alert-success" role="alert">
    {form.message}
  </div>
{:else if form?.message && !editingAthlete && !deletingAthlete}
  <div class="alert alert-danger" role="alert">
    {form.message}
  </div>
{/if}

<div class="row">
  <div class="col-12">
    <h2 class="h4">Verbundene Athleten</h2>

    <div class="card shadow-sm mt-3">
      <div class="table-responsive">
    <table class="table table-striped table-hover mb-0 align-middle">
      <thead>
        <tr>
          <th>Athlet</th>
          <th>E-Mail</th>
          {#if isCoach}
            <th>Aktionen</th>
          {/if}
        </tr>
      </thead>
      <tbody>
        {#if athletes && athletes.length > 0}
          {#each athletes as athlete}
            <tr>
              <td>{athlete.name || [athlete.firstName, athlete.lastName].filter(Boolean).join(' ') || athlete.email || 'Name nicht angegeben'}</td>
              <td>{athlete.email || 'Keine E-Mail angegeben'}</td>
              {#if isCoach}
                <td>
                  <div class="d-flex gap-1">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary"
                      onclick={() => openEditModal(athlete)}
                    >
                      Bearbeiten
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-danger"
                      onclick={() => openDeleteModal(athlete)}
                    >
                      Löschen
                    </button>
                  </div>
                </td>
              {/if}
            </tr>
          {/each}
        {:else}
          <tr>
            <td colspan={isCoach ? 3 : 2} class="text-muted text-center py-4">Noch keine verbundenen Athleten. Verwalte Anfragen unter Coaching-Anfragen.</td>
          </tr>
        {/if}
      </tbody>
    </table>
      </div>
    </div>

    {#if nrOfPages > 0}
      <nav aria-label="Page navigation">
        <ul class="pagination">
          {#each Array(nrOfPages) as _, i}
            <li class="page-item" class:active={currentPage === i + 1}>
              <a class="page-link" href="/athletes?pageNumber={i + 1}">{i + 1}</a>
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
  </div>
</div>

{#if editingAthlete}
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
          <h5 class="modal-title">Athlete bearbeiten</h5>
          <button type="button" class="btn-close" aria-label="Close" onclick={closeEditModal}></button>
        </div>

        <form
          method="POST"
          action="?/updateAthlete"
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

            <input type="hidden" name="athleteId" value={editingAthlete.id} />

            <div class="mb-3">
              <label for="editAthleteName" class="form-label">Name</label>
              <input
                type="text"
                id="editAthleteName"
                name="name"
                class="form-control"
                bind:value={editName}
                required
              />
            </div>

            <div class="mb-3">
              <label for="editAthleteEmail" class="form-label">E-Mail</label>
              <input
                type="email"
                id="editAthleteEmail"
                name="email"
                class="form-control"
                bind:value={editEmail}
                required
              />
            </div>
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

{#if deletingAthlete}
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
          <h5 class="modal-title">Athlete löschen</h5>
          <button type="button" class="btn-close" aria-label="Close" onclick={closeDeleteModal}></button>
        </div>

        <form
          method="POST"
          action="?/deleteAthlete"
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

            <input type="hidden" name="athleteId" value={deletingAthlete.id} />
            <p class="mb-0">
              Möchtest du den Athleten <strong>{deletingAthlete.name}</strong> ({deletingAthlete.email}) wirklich löschen?
            </p>
            <p class="text-muted small mt-2 mb-0">
              Hinweis: Athleten mit verknüpften Einheiten können nicht gelöscht werden (HTTP 409).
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