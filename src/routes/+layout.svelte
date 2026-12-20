<script>
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import favicon from "#lib/assets/favicon.svg";
  import BrandLogo from "#lib/components/BrandLogo.svelte";
  import Avatar from "#lib/components/Avatar.svelte";
  import { avatarState, loadAvatarImage } from "#lib/avatar-state.svelte.js";
  import { installSessionGuard, LOGIN_EXPIRED_URL } from "#lib/http-client.js";
  import { getDisplayName } from "#lib/user.js";
  import "./styles.css";

  let { data, children } = $props();
  let { user, isAuthenticated, isCoach, avatarEmoji, isDemo } = $derived(data);
  let demoDismissed = $state(false);
  let displayName = $derived(data.preferences?.displayName?.trim() || getDisplayName(user));
  let pathname = $derived(page.url.pathname);

  const links = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/workouts", label: "Einheiten" },
    { href: "/chat", label: "KI-Chat" },
    { href: "/athletes", label: "Meine Athleten", coachOnly: true },
    { href: "/coaching", label: "Coaching" }
  ];

  function isActive(href) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  onMount(() => {
    if (!isAuthenticated) return;
    loadAvatarImage(user?.email);
    // Abgelaufene Sitzung (401 vom Backend) führt sofort zum Re-Login, statt dass die Oberfläche hängen bleibt
    return installSessionGuard(window, () => goto(LOGIN_EXPIRED_URL));
  });
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<nav class="navbar navbar-expand-xl bg-white border-bottom app-navbar no-print">
  <div class="container-fluid gap-2">
    <BrandLogo href="/" size={34} class="navbar-brand me-3" />
    <button
      class="navbar-toggler"
      type="button"
      data-bs-toggle="collapse"
      data-bs-target="#navbarNav"
      aria-controls="navbarNav"
      aria-expanded="false"
      aria-label="Navigation ein- oder ausklappen"
    >
      <span class="navbar-toggler-icon"></span>
    </button>
    <div class="collapse navbar-collapse" id="navbarNav">
      <ul class="navbar-nav me-auto mb-2 mb-xl-0">
        {#if isAuthenticated}
          {#each links.filter((link) => !link.coachOnly || isCoach) as link}
            <li class="nav-item">
              <a
                class="nav-link"
                class:active={isActive(link.href)}
                aria-current={isActive(link.href) ? "page" : undefined}
                href={link.href}>{link.label}</a
              >
            </li>
          {/each}
        {/if}
      </ul>
      <div class="d-flex flex-wrap align-items-center gap-2 nav-actions">
        {#if isAuthenticated}
          <a
            href="/account"
            class="d-inline-flex align-items-center gap-2 text-decoration-none account-link"
            aria-label="Konto: {displayName}"
            title="Profil und Einstellungen"
          >
            <Avatar {user} emoji={avatarEmoji} image={avatarState.image} size={34} />
            <span class="text-body text-truncate account-name" style="max-width: 180px;" data-testid="account-name">{displayName}</span>
          </a>
          <form method="POST" action="/logout" class="m-0">
            <button type="submit" class="btn btn-outline-primary btn-sm">Abmelden</button>
          </form>
        {:else}
          <a href="/login" class="btn btn-primary btn-sm">Anmelden</a>
          <a href="/signup" class="btn btn-outline-primary btn-sm">Registrieren</a>
        {/if}
      </div>
    </div>
  </div>
</nav>

{#if isDemo && !demoDismissed}
  <div class="container mt-3 no-print">
    <div class="alert alert-secondary d-flex justify-content-between align-items-start gap-2 py-2 mb-0 small" role="note" data-testid="demo-banner">
      <span>
        <strong>Demo-/Prüfungsaccount:</strong> Dieses Konto dient der Bewertung des Semesterprojekts.
        Richtpreise sind unverbindlich, es findet keine Zahlung und keine Abrechnung statt.
      </span>
      <button type="button" class="btn-close btn-sm" aria-label="Hinweis ausblenden" onclick={() => (demoDismissed = true)}></button>
    </div>
  </div>
{/if}

<div class="container mt-3 pb-5 app-content">
  {@render children()}
</div>
