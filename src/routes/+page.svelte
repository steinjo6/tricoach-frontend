<script>
  import BrandLogo from "#lib/components/BrandLogo.svelte";
</script>

<svelte:head>
  <title>TriCoach – Triathlon-Training planen und auswerten</title>
</svelte:head>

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
