<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import Messenger from '#lib/components/Messenger.svelte';
	import StateNotice from '#lib/components/StateNotice.svelte';
	import { preventDuplicateSubmit } from '#lib/form-submit.js';
	import {
		ATHLETE_TO_COACH,
		REQUEST_MESSAGE_MAX,
		buildInviteLink,
		splitRequests,
		statusBadgeClass,
		statusLabel,
		summaryToText
	} from '#lib/coaching.js';

	let { data, form } = $props();
	let { requests, status, isCoach, isAthlete, loadError, loadStatus, me, summary, invite, threadId } = $derived(data);

	let tab = $state(untrack(() => (data.isCoach ? 'sent' : 'incoming')));
	let copyMessage = $state('');
	let target = $state(untrack(() => data.invite || ''));
	let messageText = $state('');

	let { incoming, sent } = $derived(splitRequests(requests, { email: me.email, isCoach, isAthlete }));
	let visible = $derived(
		(tab === 'incoming' ? incoming : sent).filter((item) => status === 'ALL' || item.status === status)
	);
	let accepted = $derived([...incoming, ...sent].filter((item) => item.status === 'ACCEPTED'));
	let origin = $derived(page.url.origin);
	let inviteLink = $derived(buildInviteLink(origin, me.email));
	let targetLabel = $derived(isCoach ? 'Athleten-E-Mail oder -ID' : 'E-Mail deines Coaches');

	async function copy(value, label) {
		try {
			await navigator.clipboard.writeText(value);
			copyMessage = `${label} kopiert.`;
		} catch {
			copyMessage = 'Kopieren wird von diesem Browser blockiert – bitte den Text manuell markieren.';
		}
	}

	function directionLabel(item) {
		return item.direction === ATHLETE_TO_COACH ? 'Athlet → Coach' : 'Coach → Athlet';
	}
</script>

<svelte:head>
	<title>Coaching | TriCoach</title>
</svelte:head>

<div class="py-3">
	<div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 no-print">
		<div>
			<h1 class="h2 mb-1">Coaching</h1>
			<p class="text-muted mb-0">
				Anfragen in beide Richtungen senden und beantworten, Verbindungen verwalten und mit verknüpften Personen schreiben.
			</p>
		</div>
		<div class="d-flex gap-2">
			{#if isCoach}<a href="/athletes" class="btn btn-outline-primary">Meine Athleten</a>{/if}
			<a href="/proposals" class="btn btn-outline-secondary">KI-Vorschläge</a>
		</div>
	</div>

	{#if loadError}
		<StateNotice kind="error" status={loadStatus} message={loadError} actionHref={`/coaching?status=${status}`} actionLabel="Erneut laden" />
	{/if}

	{#if form?.message}
		<div class="alert {form.success ? 'alert-success' : 'alert-danger'} no-print" role="alert">
			<div>{form.message}</div>
			{#if !form.success && form.hint && form.hint !== form.message}
				<div class="small mt-1">{form.hint}</div>
			{/if}
		</div>
	{/if}

	<div class="row g-3 mb-4 no-print">
		<div class="col-lg-6">
			<section class="card shadow-sm h-100" aria-labelledby="request-title">
				<div class="card-body">
					<h2 id="request-title" class="h5">{isCoach ? 'Athleten anfragen' : 'Coach anfragen'}</h2>
					<p class="text-muted small">
						{#if isCoach}
							Der Athlet muss die Anfrage annehmen, bevor du seine Einheiten siehst.
						{:else}
							Gib die E-Mail-Adresse deines Coaches (Coach-Code) ein. Der Coach bestätigt die Verbindung.
						{/if}
					</p>
					{#if invite}
						<div class="alert alert-info py-2 small" role="note">Einladungslink geöffnet – der Code wurde unten eingetragen. Bitte prüfen und absenden.</div>
					{/if}
					<form method="POST" action={actionUrl('request', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
						<div class="mb-2">
							<label for="target" class="form-label">{targetLabel}</label>
							<input id="target" name="target" class="form-control" autocomplete="off" bind:value={target} required />
						</div>
						<div class="mb-3">
							<label for="requestMessage" class="form-label">Nachricht (optional)</label>
							<textarea id="requestMessage" name="message" rows="2" maxlength={REQUEST_MESSAGE_MAX} class="form-control" bind:value={messageText}></textarea>
						</div>
						<button type="submit" class="btn btn-primary" data-loading-text="Wird gesendet...">Anfrage senden</button>
					</form>
					{#if isAthlete && !isCoach}
						<p class="small text-muted mt-3 mb-0">Hinweis: Anfragen von Athleten an Coaches benötigen Backend-Unterstützung; ohne sie meldet der Server einen Fehler (z. B. 403).</p>
					{/if}
				</div>
			</section>
		</div>
		<div class="col-lg-6">
			<section class="card shadow-sm h-100" aria-labelledby="invite-title">
				<div class="card-body">
					<h2 id="invite-title" class="h5">{isCoach ? 'Dein Coach-Code' : 'Dein Code'}</h2>
					<p class="text-muted small">Teile diesen Code oder Link, damit dich die Gegenseite findet. Der Code entspricht deiner E-Mail-Adresse.</p>
					<div class="input-group mb-2">
						<input class="form-control" readonly value={me.email || 'Nicht verfügbar'} aria-label="Code" />
						<button type="button" class="btn btn-outline-primary" disabled={!me.email} onclick={() => copy(me.email, 'Code')}>Code kopieren</button>
					</div>
					<div class="input-group mb-2">
						<input class="form-control" readonly value={me.email ? inviteLink : ''} aria-label="Einladungslink" />
						<button type="button" class="btn btn-outline-primary" disabled={!me.email} onclick={() => copy(inviteLink, 'Einladungslink')}>Link kopieren</button>
					</div>
					{#if copyMessage}<div class="small text-success" role="status">{copyMessage}</div>{/if}
				</div>
			</section>
		</div>
	</div>

	<section aria-labelledby="request-list-title" class="mb-4 no-print">
		<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
			<h2 id="request-list-title" class="h4 mb-0">Anfragen</h2>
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

		<ul class="nav nav-tabs mb-3" role="tablist">
			<li class="nav-item" role="presentation">
				<button class="nav-link {tab === 'incoming' ? 'active' : ''}" type="button" role="tab" aria-selected={tab === 'incoming'} onclick={() => (tab = 'incoming')}>Eingehend ({incoming.length})</button>
			</li>
			<li class="nav-item" role="presentation">
				<button class="nav-link {tab === 'sent' ? 'active' : ''}" type="button" role="tab" aria-selected={tab === 'sent'} onclick={() => (tab = 'sent')}>Gesendet ({sent.length})</button>
			</li>
		</ul>

		{#if visible.length > 0}
			<div class="list-group">
				{#each visible as item (item.id)}
					<div class="list-group-item p-3">
						<div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
							<div class="min-w-0">
								<strong>{item.partnerName}</strong>
								<div class="text-muted small">
									{directionLabel(item)}{#if item.partnerEmail && item.partnerEmail !== item.partnerName} · {item.partnerEmail}{/if}
									{#if item.createdAt} · {new Date(item.createdAt).toLocaleDateString('de-CH')}{/if}
								</div>
								{#if item.message}<div class="small fst-italic mt-1">«{item.message}»</div>{/if}
							</div>
							<div class="d-flex flex-wrap align-items-center gap-2">
								<span class="badge {statusBadgeClass(item.status)}">{statusLabel(item.status)}</span>
								{#if item.canAccept}
									<form method="POST" action={actionUrl('accept', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={item.id} />
										<button type="submit" class="btn btn-sm btn-success" data-loading-text="Wird angenommen...">Annehmen</button>
									</form>
								{/if}
								{#if item.canDecline}
									<form method="POST" action={actionUrl('decline', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={item.id} />
										<button type="submit" class="btn btn-sm btn-outline-danger" data-loading-text="Wird abgelehnt...">Ablehnen</button>
									</form>
								{/if}
								{#if item.canWithdraw || item.canEnd}
									<form method="POST" action={actionUrl('withdraw', page.url.searchParams)} use:enhance={preventDuplicateSubmit}>
										<input type="hidden" name="requestId" value={item.id} />
										<button type="submit" class="btn btn-sm btn-outline-secondary" data-loading-text="Wird entfernt...">
											{item.canEnd ? 'Verbindung beenden' : 'Zurückziehen'}
										</button>
									</form>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
		{:else if !loadError}
			<StateNotice
				kind="empty"
				title={tab === 'incoming' ? 'Keine eingehenden Anfragen' : 'Keine gesendeten Anfragen'}
				message="Für diesen Status sind keine Anfragen vorhanden."
			/>
		{/if}
	</section>

	<div class="no-print">
		<Messenger threads={accepted} {me} {isCoach} initialThreadId={threadId} />
	</div>

	<section class="card shadow-sm mb-4" aria-labelledby="summary-title" id="week-summary">
		<div class="card-header bg-transparent d-flex flex-wrap justify-content-between align-items-center gap-2">
			<h2 id="summary-title" class="h5 mb-0">Wochen-Summary {summary.from} bis {summary.to}</h2>
			<div class="d-flex gap-2 no-print">
				<button type="button" class="btn btn-outline-primary btn-sm" disabled={summary.rows.length === 0} onclick={() => copy(summaryToText(summary), 'Wochen-Summary')}>Als Text kopieren</button>
				<button type="button" class="btn btn-outline-secondary btn-sm" onclick={() => window.print()}>Drucken</button>
			</div>
		</div>
		<div class="card-body">
			{#if summary.unavailable}
				<StateNotice kind="error" status={503} message="Die Wochendaten konnten nicht geladen werden." actionHref="/coaching" actionLabel="Erneut laden" />
			{:else if summary.rows.length === 0}
				<p class="text-muted mb-0">In dieser Woche sind keine Einheiten geplant.</p>
			{:else}
				<div class="table-responsive">
					<table class="table table-sm align-middle mb-0">
						<thead>
							<tr><th scope="col">{isCoach ? 'Athlet' : 'Person'}</th><th scope="col">Einheiten</th><th scope="col">Distanz (erreicht / geplant)</th><th scope="col">Dauer</th><th scope="col">Ø RPE</th></tr>
						</thead>
						<tbody>
							{#each summary.rows as row}
								<tr>
									<td>{row.athlete}</td>
									<td>{row.completed} / {row.planned}</td>
									<td>{row.actualKm.toFixed(1)} / {row.plannedKm.toFixed(1)} km</td>
									<td>{Math.round(row.actualMinutes)} min</td>
									<td>{row.averageRpe == null ? '–' : row.averageRpe.toFixed(1)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
			<p class="small text-muted mt-2 mb-0">Zusammenfassung der geplanten und abgeschlossenen Einheiten der aktuellen Woche.</p>
		</div>
	</section>
</div>
