<script>
  import BrandLogo from "#lib/components/BrandLogo.svelte";
  import { getDisplayName } from "#lib/user.js";

  let { data } = $props();
  let { isAuthenticated, user } = $derived(data);
  let displayName = $derived(getDisplayName(user, ""));
</script>

<svelte:head>
  <title>TriCoach – Triathlon-Training planen und auswerten</title>
</svelte:head>

{#if isAuthenticated}
  <div class="py-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div>
        <h1 class="h2 mb-1">Willkommen bei TriCoach{displayName ? `, ${displayName}` : ''}!</h1>
        <p class="text-muted mb-0">Übersicht deiner Trainingsdaten, Kennzahlen und Einheiten.</p>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <a href="/dashboard" class="btn btn-primary">Zum Dashboard</a>
        <a href="/workouts" class="btn btn-outline-primary">Einheiten ansehen</a>
      </div>
    </div>
  </div>
{:else}
  <div class="row justify-content-center py-4">
    <div class="col-md-8 col-lg-6">
      <div class="card hero-card overflow-hidden">
        <div class="hero-panel p-4 text-center">
          <BrandLogo size={56} class="justify-content-center bg-white rounded-4 px-3 py-2" />
          <p class="mt-3 mb-0 opacity-75">Triathlon-Training planen, auswerten und gemeinsam mit Coach oder Athlet begleiten.</p>
        </div>
        <div class="card-body text-center p-4">
          <h1 class="h4">Los geht's</h1>
          <p class="text-muted">Melde dich an oder erstelle ein neues Konto.</p>
          <div class="d-grid d-sm-flex justify-content-center gap-2">
            <a href="/login" class="btn btn-primary px-4">Anmelden</a>
            <a href="/signup" class="btn btn-outline-primary px-4">Registrieren</a>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
