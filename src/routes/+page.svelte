<script>
  let { data } = $props();
  let { isAuthenticated, user } = $derived(data);
</script>

{#if isAuthenticated}
  <div class="py-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
      <div>
        <h1 class="h2 mb-1">Welcome to TriCoach{user?.name ? `, ${user.name}` : ''}!</h1>
        <p class="text-muted mb-0">Übersicht deiner Trainingsdaten, KPIs und Einheiten.</p>
      </div>
      <div class="d-flex gap-2">
        <a href="/dashboard" class="btn btn-primary">Open Dashboard</a>
        <a href="/workouts" class="btn btn-outline-primary">View Workouts</a>
      </div>
    </div>
  </div>
{:else}
  <div class="container mt-5">
    <div class="row justify-content-center">
      <div class="col-md-6">
        <div class="card">
          <div class="card-header">Welcome to TriCoach</div>
          <div class="card-body text-center">
            <h5 class="card-title">Get Started</h5>
            <p class="card-text">
              Please log in to access your account or sign up to create a new one.
            </p>
            <a href="/login" class="btn btn-primary me-2">Login</a>
            <a href="/signup" class="btn btn-outline-primary">Sign Up</a>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}