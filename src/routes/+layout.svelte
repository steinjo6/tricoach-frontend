<script>
  import favicon from "#lib/assets/favicon.svg";
  import "./styles.css";

  let { data, children } = $props();
  let { user, isAuthenticated, isCoach } = $derived(data);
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
            <a class="nav-link" href="/workouts">Workouts</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/races">Races</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/chat">AI Chat</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/proposals">Proposals</a>
          </li>
          {#if isCoach}
            <li class="nav-item">
              <a class="nav-link" href="/athletes">Athletes</a>
            </li>
          {/if}
          <li class="nav-item">
            <a class="nav-link" href="/account">Account</a>
          </li>
        {/if}
      </ul>
      <div class="d-flex">
        {#if isAuthenticated}
          <span class="navbar-text me-2">{user.name}</span>
          <form method="POST" action="/logout" style="display: inline;">
            <button type="submit" class="btn btn-primary">Log Out</button>
          </form>
        {:else}
          <a href="/login" class="btn btn-primary me-2">Login</a>
          <a href="/signup" class="btn btn-outline-primary">Sign Up</a>
        {/if}
      </div>
    </div>
  </div>
</nav>

<div class="container mt-3">
  {@render children()}
</div>