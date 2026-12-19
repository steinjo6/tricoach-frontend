<script>
  import { enhance } from '$app/forms';
  import { preventDuplicateSubmit } from '#lib/form-submit.js';

  let { form } = $props();
  let selectedRole = $state('');
</script>

<div class="container py-4">
  <div class="row justify-content-center">
    <div class="col-lg-10 col-xl-9">
      <div class="card shadow-sm">
        <div class="card-header">
          <h1 class="h3 mb-1">TriCoach-Konto erstellen</h1>
          <p class="mb-0 text-muted">Wähle deine Rolle und vergleiche den unverbindlichen Richtpreis.</p>
        </div>
        <div class="card-body">
          <form
            method="POST"
            action="?/signup"
            class="needs-validation"
            use:enhance={preventDuplicateSubmit}
          >
            {#if form?.error}
              <div class="alert alert-danger" role="alert">
                {form.error}
              </div>
            {/if}

            <fieldset class="mb-4">
              <legend class="h5">Rolle auswählen</legend>
              <div class="row g-3">
                <div class="col-md-6">
                  <label class="card h-100 p-3" class:border-primary={selectedRole === 'ATHLETE'}>
                    <span class="d-flex gap-2 align-items-start">
                      <input class="form-check-input mt-1" type="radio" name="role" value="ATHLETE" bind:group={selectedRole} required />
                      <span>
                        <span class="h5 d-block mb-1">Athlete</span>
                        <span class="text-muted d-block mb-3">Eigene Trainings planen, GPX-Einheiten hochladen und Soll-Ist-Werte vergleichen.</span>
                        <strong class="fs-5">CHF 7.99 / Monat</strong>
                        <span class="d-block">oder CHF 76 / Jahr <small class="text-muted">(ca. 20 % günstiger)</small></span>
                      </span>
                    </span>
                  </label>
                </div>
                <div class="col-md-6">
                  <label class="card h-100 p-3" class:border-primary={selectedRole === 'COACH'}>
                    <span class="d-flex gap-2 align-items-start">
                      <input class="form-check-input mt-1" type="radio" name="role" value="COACH" bind:group={selectedRole} required />
                      <span>
                        <span class="h5 d-block mb-1">Coach</span>
                        <span class="text-muted d-block mb-3">Athleten-Verbindungen verwalten, Einheiten planen und Trainingsfortschritt begleiten.</span>
                        <strong class="fs-5">CHF 18.99 / Monat</strong>
                        <span class="d-block">oder CHF 182 / Jahr <small class="text-muted">(ca. 20 % günstiger)</small></span>
                      </span>
                    </span>
                  </label>
                </div>
              </div>
              <p class="alert alert-info mt-3 mb-0" role="note">
                Unverbindliche Richtpreisübersicht. Im System finden keine Zahlung, kein Checkout und keine Abrechnung statt.
              </p>
            </fieldset>

            <div class="row">
              <div class="col-md-6 mb-3">
                <label for="firstName" class="form-label">Vorname (optional)</label>
                <input type="text" class="form-control" id="firstName" name="firstName" autocomplete="given-name" />
              </div>
              <div class="col-md-6 mb-3">
                <label for="lastName" class="form-label">Nachname (optional)</label>
                <input type="text" class="form-control" id="lastName" name="lastName" autocomplete="family-name" />
              </div>
            </div>

            <div class="mb-3">
              <label for="email" class="form-label">E-Mail</label>
              <input type="email" class="form-control" id="email" name="email" autocomplete="email" required />
            </div>
            <div class="mb-3">
              <label for="password" class="form-label">Passwort</label>
              <input type="password" class="form-control" id="password" name="password" autocomplete="new-password" required />
            </div>

            <div class="d-flex flex-wrap gap-3 align-items-center">
              <button type="submit" class="btn btn-primary" data-loading-text="Wird registriert...">Konto erstellen</button>
              <a href="/login">Bereits registriert? Anmelden</a>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</div>
