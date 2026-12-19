<script>
  import favicon from "#lib/assets/favicon.svg";
  import "./styles.css";

  let { data, children } = $props();
  let { user, isAuthenticated, isCoach } = $derived(data);
  let displayName = $derived(
    user?.name ||
      [user?.given_name, user?.family_name].filter(Boolean).join(' ') ||
      user?.email ||
      'Konto'
  );
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<nav class="navbar navbar-expand-lg bg-light">
  <div class="container-fluid">
    <a class="navbar-brand" href="/">TriCoach</a>
    <button
      class="navbar-toggler"
      type="button"
      data-bs-toggle="collapse"
      data-bs-target="#navbarNav"
      aria-controls="navbarNav"
      aria-expanded="false"
      aria-label="Toggle navigation"
    >
      <span class="navbar-toggler-icon"></span>
    </button>
    <div class="collapse navbar-collapse" id="navbarNav">
      <ul class="navbar-nav me-auto mb-2 mb-lg-0">
        {#if isAuthenticated}
          <li class="nav-item">
            <a class="nav-link" href="/dashboard">Dashboard</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/workouts">Einheiten</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/races">Wettkämpfe</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/chat">AI-Chat</a>
          </li>
          {#if isCoach}
            <li class="nav-item">
              <a class="nav-link" href="/athletes">Meine Athleten</a>
            </li>
          {/if}
          <li class="nav-item">
            <a class="nav-link" href="/coaching">Coaching-Anfragen</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/account">Konto</a>
          </li>
        {/if}
      </ul>
      <div class="d-flex">
        {#if isAuthenticated}
          <span class="navbar-text me-2">{displayName}</span>
          <form method="POST" action="/logout" style="display: inline;">
            <button type="submit" class="btn btn-primary">Abmelden</button>
          </form>
        {:else}
          <a href="/login" class="btn btn-primary me-2">Anmelden</a>
          <a href="/signup" class="btn btn-outline-primary">Registrieren</a>
        {/if}
      </div>
    </div>
  </div>
</nav>

<div class="container mt-3">
  {@render children()}
</div>