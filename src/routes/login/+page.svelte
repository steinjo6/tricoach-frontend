<script>
  import { enhance } from '$app/forms';
  import { preventDuplicateSubmit } from '#lib/form-submit.js';
  import { page } from '$app/state';
  import BrandLogo from '#lib/components/BrandLogo.svelte';

  let { form } = $props();
  let sessionExpired = $derived(page.url.searchParams.get('expired') === '1');
</script>

<svelte:head>
  <title>Anmelden | TriCoach</title>
</svelte:head>

<div class="row justify-content-center py-3 py-md-5">
  <div class="col-md-8 col-lg-6 col-xl-5">
    <div class="card hero-card overflow-hidden">
      <div class="hero-panel p-4 text-center">
        <BrandLogo size={52} class="justify-content-center bg-white rounded-4 px-3 py-2" />
        <p class="mt-3 mb-0 opacity-75">Willkommen zurück! Melde dich an, um deine Trainings zu planen und auszuwerten.</p>
      </div>
      <div class="card-body p-4">
        <h1 class="h4 mb-3">Anmelden</h1>
        {#if sessionExpired && !form?.error}
          <div class="alert alert-warning" role="status" data-testid="session-expired">Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.</div>
        {/if}
        {#if form?.error}
          <div class="alert alert-danger" role="alert">{form.error}</div>
        {/if}
        <form method="POST" use:enhance={preventDuplicateSubmit}>
          <div class="mb-3">
            <label for="email" class="form-label">E-Mail</label>
            <input
              type="email"
              class="form-control form-control-lg"
              id="email"
              name="email"
              autocomplete="email"
              placeholder="name@beispiel.ch"
              required
            />
          </div>
          <div class="mb-4">
            <label for="password" class="form-label">Passwort</label>
            <input
              type="password"
              class="form-control form-control-lg"
              id="password"
              name="password"
              autocomplete="current-password"
              required
            />
          </div>
          <div class="d-grid gap-2">
            <button type="submit" class="btn btn-primary btn-lg" data-loading-text="Wird angemeldet...">Anmelden</button>
            <a href="/signup" class="btn btn-outline-primary">Noch kein Konto? Registrieren</a>
          </div>
        </form>
      </div>
    </div>
  </div>
</div>
