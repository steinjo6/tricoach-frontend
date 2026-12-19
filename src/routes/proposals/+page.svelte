<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import StateNotice from '#lib/components/StateNotice.svelte';
	import { preventDuplicateSubmit } from '#lib/form-submit.js';
	import { formatDuration, formatNum, sportMeta } from '#lib/workout-view.js';

	let { data, form } = $props();
	let { proposals, state, selectedId, selectedError, loadError, loadStatus, isCoach } = $derived(data);

	const STATE_LABELS = {
		PROPOSED: ['Zur Prüfung', 'text-bg-warning'],
		APPROVED: ['Freigegeben', 'text-bg-info'],
		APPLIED: ['Übernommen', 'text-bg-success'],
		REJECTED: ['Abgelehnt', 'text-bg-secondary']
	};

	function label(value) {
		return STATE_LABELS[value] ?? ['Unbekannt', 'text-bg-secondary'];
	}

	function line(workout) {
		if (!workout) return '–';
		const sport = sportMeta(workout.sportType);
		return `${sport.icon} ${workout.title || sport.label} · ${workout.scheduledDate ?? 'ohne Datum'} · ${formatDuration(workout.durationMinutes)} · ${formatNum(workout.distanceKm)} km`;
	}
</script>

<svelte:head>
	<title>KI-Vorschläge | TriCoach</title>
</svelte:head>

<div class="py-3">
	<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
		<div>
			<h1 class="h2 mb-1">KI-Vorschläge</h1>
			<p class="text-muted mb-0">Die KI schlägt Anpassungen geplanter Einheiten vor – ein Coach gibt sie frei oder lehnt sie ab.</p>
		</div>
		<form method="GET" action="/proposals" class="d-flex align-items-center gap-2">
			<label for="state" class="form-label mb-0">Status</label>
			<select id="state" name="state" class="form-select form-select-sm" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
				<option value="ALL" selected={state === 'ALL'}>Alle</option>
				<option value="PROPOSED" selected={state === 'PROPOSED'}>Zur Prüfung</option>
				<option value="APPLIED" selected={state === 'APPLIED'}>Übernommen</option>
				<option value="REJECTED" selected={state === 'REJECTED'}>Abgelehnt</option>
			</select>
		</form>
	</div>

	{#if loadError}
		<StateNotice kind="error" status={loadStatus} message={loadError} actionHref="/proposals" actionLabel="Erneut laden" />
	{/if}
	{#if selectedError}
		<StateNotice kind="error" status={404} title="Vorschlag nicht verfügbar" message={selectedError} />
	{/if}
	{#if form?.message}
		<div class="alert {form.success ? 'alert-success' : 'alert-danger'}" role="alert">{form.message}</div>
	{/if}

	{#if proposals.length > 0}
		<div class="vstack gap-3">
			{#each proposals as proposal (proposal.id)}
				{@const [stateLabel, stateClass] = label(proposal.state)}
				<article class="card shadow-sm {proposal.id === selectedId ? 'border-primary border-2' : ''}" id={`proposal-${proposal.id}`}>
					<div class="card-body">
						<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
							<h2 class="h6 mb-0">{proposal.proposedWorkout?.title || 'Anpassungsvorschlag'}</h2>
							<span class="badge {stateClass}">{stateLabel}</span>
						</div>
						{#if proposal.reason}<p class="small mb-2">{proposal.reason}</p>{/if}
						<dl class="row small mb-2">
							<dt class="col-sm-3">Bisher</dt>
							<dd class="col-sm-9">{line(proposal.originalSnapshot)}</dd>
							<dt class="col-sm-3">Vorschlag</dt>
							<dd class="col-sm-9">{line(proposal.proposedWorkout)}</dd>
							{#if proposal.rpe != null || proposal.painLevel != null}
								<dt class="col-sm-3">Auslöser</dt>
								<dd class="col-sm-9 mb-0">RPE {proposal.rpe ?? '–'} · Schmerz {proposal.painLevel ?? '–'} · Mental {proposal.mentalScore ?? '–'}</dd>
							{/if}
						</dl>
						{#if isCoach && proposal.state === 'PROPOSED'}
							<div class="d-flex gap-2">
								<form method="POST" action={actionUrl('approve', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
									<input type="hidden" name="proposalId" value={proposal.id} />
									<button type="submit" class="btn btn-success btn-sm" data-loading-text="Wird freigegeben...">Freigeben</button>
								</form>
								<form method="POST" action={actionUrl('reject', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
									<input type="hidden" name="proposalId" value={proposal.id} />
									<button type="submit" class="btn btn-outline-danger btn-sm" data-loading-text="Wird abgelehnt...">Ablehnen</button>
								</form>
							</div>
						{:else if !isCoach && proposal.state === 'PROPOSED'}
							<p class="small text-muted mb-0">Wartet auf die Freigabe deines Coaches.</p>
						{/if}
					</div>
				</article>
			{/each}
		</div>
	{:else if !loadError}
		<StateNotice kind="empty" title="Keine Vorschläge" message="Aktuell liegen keine KI-Vorschläge vor. Frag im KI-Chat nach einer Anpassung deiner Einheiten." actionHref="/chat" actionLabel="Zum KI-Chat" />
	{/if}
</div>
