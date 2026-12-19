<script>
	import { enhance } from '$app/forms';
	import { preventDuplicateSubmit } from '#lib/form-submit.js';

	let { data, form } = $props();
	let { requests, status, isCoach, isAthlete, loadError } = $derived(data);
</script>

<svelte:head>
	<title>Coaching-Anfragen | TriCoach</title>
</svelte:head>

<div class="container py-4">
	<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
		<div>
			<h1 class="h2 mb-1">Coaching-Anfragen</h1>
			<p class="text-muted mb-0">
				{#if isAthlete}Coach-Verbindungen anfragen und den Status verfolgen.{:else}Anfragen von Athleten verwalten.{/if}
			</p>
		</div>
		{#if isCoach}
			<a href="/athletes" class="btn btn-outline-primary">Meine Athleten</a>
		{/if}
	</div>

	{#if loadError}
		<div class="alert alert-warning d-flex justify-content-between align-items-center" role="alert">
			<span>{loadError}</span>
			<a class="btn btn-sm btn-outline-warning" href={`/coaching?status=${status}`}>Erneut laden</a>
		</div>
	{/if}

	{#if form?.message}
		<div class="alert {form.success ? 'alert-success' : 'alert-danger'}" role="alert">{form.message}</div>
	{/if}

	{#if isAthlete}
		<section class="card shadow-sm mb-4" aria-labelledby="request-coach-title">
			<div class="card-body">
				<h2 id="request-coach-title" class="h5">Coach anfragen</h2>
				<p class="text-muted">Gib die Coach-ID ein, die du direkt von deinem Coach erhalten hast.</p>
				<form method="POST" action="?/request" use:enhance={preventDuplicateSubmit} class="row g-2 align-items-end">
					<div class="col-sm-8 col-md-6">
						<label for="coachId" class="form-label">Coach-ID</label>
						<input id="coachId" name="coachId" class="form-control" autocomplete="off" required />
					</div>
					<div class="col-sm-auto">
						<button type="submit" class="btn btn-primary" data-loading-text="Wird gesendet...">Anfrage senden</button>
					</div>
				</form>
			</div>
		</section>
	{/if}

	<section aria-labelledby="request-list-title">
		<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
			<h2 id="request-list-title" class="h4 mb-0">Deine Anfragen</h2>
			<form method="GET" action="/coaching" class="d-flex align-items-center gap-2">
				<label for="status" class="form-label mb-0">Status</label>
				<select id="status" name="status" class="form-select form-select-sm" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
					<option value="PENDING" selected={status === 'PENDING'}>Offen</option>
					<option value="ACCEPTED" selected={status === 'ACCEPTED'}>Angenommen</option>
					<option value="DECLINED" selected={status === 'DECLINED'}>Abgelehnt</option>
					<option value="ALL" selected={status === 'ALL'}>Alle</option>
				</select>
			</form>
		</div>

		{#if requests.length > 0}
			<div class="list-group">
				{#each requests as coachingRequest (coachingRequest.id)}
					{@const requestStatus = String(coachingRequest.status || 'PENDING').toUpperCase()}
					<div class="list-group-item p-3">
						<div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
							<div>
								<strong>{isCoach ? (coachingRequest.athleteName || coachingRequest.athleteEmail || 'Athlete') : (coachingRequest.coachName || coachingRequest.coachEmail || 'Coach')}</strong>
								<div class="text-muted small">
									{coachingRequest.athleteEmail || coachingRequest.coachEmail || ''}
									{#if coachingRequest.createdAt} · {new Date(coachingRequest.createdAt).toLocaleDateString('de-CH')}{/if}
								</div>
							</div>
							<div class="d-flex flex-wrap align-items-center gap-2">
								<span class="badge {requestStatus === 'ACCEPTED' ? 'text-bg-success' : requestStatus === 'PENDING' ? 'text-bg-warning' : 'text-bg-secondary'}">{requestStatus}</span>
								{#if isCoach && requestStatus === 'PENDING'}
									<form method="POST" action="?/accept" use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={coachingRequest.id} />
										<button type="submit" class="btn btn-sm btn-success" data-loading-text="Wird angenommen...">Annehmen</button>
									</form>
									<form method="POST" action="?/decline" use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={coachingRequest.id} />
										<button type="submit" class="btn btn-sm btn-outline-danger" data-loading-text="Wird abgelehnt...">Ablehnen</button>
									</form>
								{/if}
								{#if (isAthlete && requestStatus === 'PENDING') || (isCoach && requestStatus === 'ACCEPTED')}
									<form method="POST" action="?/withdraw" use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={coachingRequest.id} />
										<button type="submit" class="btn btn-sm btn-outline-secondary" data-loading-text="Wird entfernt...">
											{isCoach ? 'Verbindung beenden' : 'Zurückziehen'}
										</button>
									</form>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="card border-0 bg-light">
				<div class="card-body text-center py-4 text-muted">Für diesen Status sind keine Anfragen vorhanden.</div>
			</div>
		{/if}
	</section>
</div>
