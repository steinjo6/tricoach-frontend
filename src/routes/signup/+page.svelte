<script>
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { preventDuplicateSubmit } from '#lib/form-submit.js';
  import BrandLogo from '#lib/components/BrandLogo.svelte';

  let { form } = $props();
  let selectedRole = $state(untrack(() => form?.values?.role || ''));
  let fieldErrors = $derived(form?.fieldErrors ?? {});

  const plans = [
    {
      role: 'ATHLETE',
      title: 'Athlet',
      text: 'Eigene Trainings planen, GPX-Einheiten hochladen und geplante und absolvierte Werte vergleichen.',
      monthly: 'CHF 7.99 / Monat',
      yearly: 'CHF 76 / Jahr'
    },
    {
      role: 'COACH',
      title: 'Coach',
      text: 'Athleten-Verbindungen verwalten, Einheiten planen und Trainingsfortschritt begleiten.',
      monthly: 'CHF 18.99 / Monat',
      yearly: 'CHF 182 / Jahr'
    }
  ];
</script>

<svelte:head>
  <title>Registrieren | TriCoach</title>
</svelte:head>

<div class="row justify-content-center py-3">
  <div class="col-lg-10 col-xl-9">
    <div class="card hero-card overflow-hidden">
      <div class="hero-panel p-4 d-flex flex-wrap align-items-center gap-3">
        <BrandLogo size={46} class="bg-white rounded-4 px-3 py-2" />
        <div>
          <h1 class="h3 mb-1 text-white">TriCoach-Konto erstellen</h1>
          <p class="mb-0 opacity-75">Wähle deine Rolle und vergleiche den unverbindlichen Richtpreis.</p>
        </div>
      </div>
      <div class="card-body p-4">
        <form method="POST" action="?/signup" use:enhance={preventDuplicateSubmit}>
          {#if form?.error}
            <div class="alert alert-danger" role="alert">{form.error}</div>
          {/if}

          <fieldset class="mb-4">
            <legend class="h5">Rolle auswählen</legend>
            <div class="row g-3">
              {#each plans as plan}
                <div class="col-md-6">
                  <label
                    class="card h-100 p-3 plan-card"
                    class:border-primary={selectedRole === plan.role}
                    class:plan-selected={selectedRole === plan.role}
                  >
                    <span class="d-flex gap-2 align-items-start">
                      <input class="form-check-input mt-1" type="radio" name="role" value={plan.role} bind:group={selectedRole} required />
                      <span>
                        <span class="h5 d-block mb-1">{plan.title}</span>
                        <span class="text-muted d-block mb-3">{plan.text}</span>
                        <strong class="fs-5">{plan.monthly}</strong>
                        <span class="d-block">oder {plan.yearly} <small class="text-muted">(ca. 20 % günstiger)</small></span>
                      </span>
                    </span>
                  </label>
                </div>
              {/each}
            </div>
            <p class="alert alert-info mt-3 mb-0" role="note">
              Unverbindliche Richtpreisübersicht. Im System finden keine Zahlung, kein Checkout und keine Abrechnung statt.
            </p>
          </fieldset>

          <div class="row">
            <div class="col-md-6 mb-3">
              <label for="firstName" class="form-label">Vorname <span class="text-danger" aria-hidden="true">*</span></label>
              <input
                type="text"
                class="form-control"
                class:is-invalid={fieldErrors.firstName}
                id="firstName"
                name="firstName"
                autocomplete="given-name"
                value={form?.values?.firstName ?? ''}
                required
                aria-describedby={fieldErrors.firstName ? 'firstName-error' : undefined}
              />
              {#if fieldErrors.firstName}<div id="firstName-error" class="invalid-feedback">{fieldErrors.firstName}</div>{/if}
            </div>
            <div class="col-md-6 mb-3">
              <label for="lastName" class="form-label">Nachname <span class="text-danger" aria-hidden="true">*</span></label>
              <input
                type="text"
                class="form-control"
                class:is-invalid={fieldErrors.lastName}
                id="lastName"
                name="lastName"
                autocomplete="family-name"
                value={form?.values?.lastName ?? ''}
                required
                aria-describedby={fieldErrors.lastName ? 'lastName-error' : undefined}
              />
              {#if fieldErrors.lastName}<div id="lastName-error" class="invalid-feedback">{fieldErrors.lastName}</div>{/if}
            </div>
          </div>

          <div class="mb-3">
            <label for="email" class="form-label">E-Mail <span class="text-danger" aria-hidden="true">*</span></label>
            <input
              type="email"
              class="form-control"
              class:is-invalid={fieldErrors.email}
              id="email"
              name="email"
              autocomplete="email"
              value={form?.values?.email ?? ''}
              required
            />
            {#if fieldErrors.email}<div class="invalid-feedback">{fieldErrors.email}</div>{/if}
          </div>
          <div class="mb-4">
            <label for="password" class="form-label">Passwort <span class="text-danger" aria-hidden="true">*</span></label>
            <input
              type="password"
              class="form-control"
              class:is-invalid={fieldErrors.password}
              id="password"
              name="password"
              autocomplete="new-password"
              required
            />
            {#if fieldErrors.password}<div class="invalid-feedback">{fieldErrors.password}</div>{/if}
          </div>

          <div class="d-flex flex-wrap gap-3 align-items-center">
            <button type="submit" class="btn btn-primary btn-lg px-4" data-loading-text="Wird registriert...">Konto erstellen</button>
            <a href="/login">Bereits registriert? Anmelden</a>
          </div>
        </form>
      </div>
    </div>
  </div>
</div>

<style>
  .plan-card {
    cursor: pointer;
    border: 2px solid #e2e8f0;
    transition: box-shadow 0.15s ease, border-color 0.15s ease;
  }
  .plan-card:hover {
    box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
  }
  .plan-selected {
    background: #f0f9ff;
  }
</style>
