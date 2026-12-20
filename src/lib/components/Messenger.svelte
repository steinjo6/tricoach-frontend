<script>
	import { onDestroy, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { LOGIN_EXPIRED_URL } from '#lib/http-client.js';
	import { buildDraftQuery, sportMeta } from '#lib/workout-view.js';
	import {
		MESSAGE_MAX_LENGTH,
		fetchMessages,
		formatWorkoutProposal,
		mergeMessages,
		sendMessage,
		validateMessageBody
	} from '#lib/messenger.js';

	/**
	 * Coach-Athlet-Messenger gegen den Backend-Endpunkt `/api/coaching/requests/{id}/messages`.
	 * Ist der Endpunkt nicht erreichbar, bleibt der Messenger mit einem klaren Hinweis und Wiederholen-Button ausgeblendet,
	 * statt Nachrichten nur lokal zu speichern.
	 * @type {{ threads: Array<object>, me: { email: string }, isCoach: boolean, initialThreadId?: string }}
	 */
	let { threads, me, isCoach, initialThreadId = '' } = $props();

	const POLL_INTERVAL_MS = 20_000;

	let preferredId = $state(untrack(() => initialThreadId));
	let messages = $state([]);
	let hasMore = $state(false);
	let nextCursor = $state(null);
	let status = $state('loading'); // loading | online | unavailable
	let loadError = $state('');
	let text = $state('');
	let error = $state('');
	let sending = $state(false);
	let showProposal = $state(false);
	let proposal = $state({ title: '', sportType: 'RUN', scheduledDate: '', durationMinutes: 60, distanceKm: '', note: '' });
	let listEl = $state(null);
	let timer = null;

	// Auswahl bleibt gültig, auch wenn Threads erst nach dem Annehmen einer Anfrage erscheinen
	let selectedId = $derived(threads.some((item) => item.id === preferredId) ? preferredId : (threads[0]?.id ?? ''));
	let selected = $derived(threads.find((item) => item.id === selectedId) ?? null);

	async function scrollDown() {
		await tick();
		if (listEl) listEl.scrollTop = listEl.scrollHeight;
	}

	async function handleFailure(result) {
		if (result.unauthorized) {
			await goto(LOGIN_EXPIRED_URL);
			return;
		}
		if (result.unavailable) {
			status = 'unavailable';
			loadError = result.message;
		} else {
			error = result.message;
		}
	}

	async function load(id, { silent = false } = {}) {
		if (!id) return;
		if (!silent) status = 'loading';
		const result = await fetchMessages(id);
		if (id !== selectedId) return; // Thread wurde inzwischen gewechselt
		if (!result.ok) {
			if (!silent || result.unavailable) await handleFailure(result);
			return;
		}
		messages = silent ? mergeMessages(messages, result.messages) : result.messages;
		if (!silent) {
			hasMore = result.hasMore;
			nextCursor = result.nextCursor;
		}
		status = 'online';
		loadError = '';
		void scrollDown();
	}

	async function loadOlder() {
		const result = await fetchMessages(selectedId, { cursor: nextCursor ?? '' });
		if (!result.ok) return handleFailure(result);
		messages = mergeMessages(messages, result.messages);
		hasMore = result.hasMore;
		nextCursor = result.nextCursor;
	}

	$effect(() => {
		// Thread-Wechsel: Verlauf neu laden und regelmässig auf neue Nachrichten prüfen
		const id = selectedId;
		messages = [];
		hasMore = false;
		nextCursor = null;
		error = '';
		untrack(() => void load(id));
		clearInterval(timer);
		if (id) timer = setInterval(() => status === 'online' && void load(id, { silent: true }), POLL_INTERVAL_MS);
		return () => clearInterval(timer);
	});

	onDestroy(() => clearInterval(timer));

	async function deliver(body) {
		sending = true;
		error = '';
		try {
			const result = await sendMessage(selectedId, body);
			if (!result.ok) {
				await handleFailure(result);
				return false;
			}
			messages = mergeMessages(messages, [result.message]);
			void scrollDown();
			return true;
		} finally {
			sending = false;
		}
	}

	async function sendText(event) {
		event.preventDefault();
		if (sending) return;
		const validated = validateMessageBody(text);
		if ('error' in validated) {
			error = validated.error;
			return;
		}
		if (await deliver(validated.body)) text = '';
	}

	async function sendProposal(event) {
		event.preventDefault();
		if (sending) return;
		const formatted = formatWorkoutProposal(proposal);
		if ('error' in formatted) {
			error = formatted.error;
			return;
		}
		if (await deliver(formatted.body)) {
			proposal = { title: '', sportType: 'RUN', scheduledDate: '', durationMinutes: 60, distanceKm: '', note: '' };
			showProposal = false;
		}
	}

	function draftHref(draft) {
		const base = isCoach ? { scope: 'ATHLETES', ...(selected?.partnerAthleteId ? { athleteId: selected.partnerAthleteId } : {}) } : { scope: 'OWN' };
		return `/workouts?${buildDraftQuery(draft, base)}`;
	}

	function time(value) {
		return value ? new Date(value).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '';
	}
</script>

<section class="card shadow-sm mb-4" aria-labelledby="messenger-title">
	<div class="card-header bg-transparent d-flex justify-content-between align-items-center gap-2">
		<h2 id="messenger-title" class="h5 mb-0">Messenger</h2>
		{#if status === 'online'}<span class="badge text-bg-success" data-testid="messenger-online">Verbunden</span>{/if}
	</div>
	<div class="card-body">
		{#if threads.length === 0}
			<p class="text-muted mb-0">Der Messenger steht für verknüpfte Coach-Athlet-Paare zur Verfügung. Sobald eine Anfrage angenommen wurde, erscheint hier der Thread.</p>
		{:else}
			<div class="row g-3">
				<div class="col-md-4">
					<div class="list-group" role="tablist" aria-label="Threads">
						{#each threads as thread (thread.id)}
							<button
								type="button"
								role="tab"
								aria-selected={selectedId === thread.id}
								class="list-group-item list-group-item-action {selectedId === thread.id ? 'active' : ''}"
								onclick={() => (preferredId = thread.id)}
							>
								{thread.partnerName}
							</button>
						{/each}
					</div>
				</div>
				<div class="col-md-8">
					{#if status === 'unavailable'}
						<div class="alert alert-warning" role="status" data-testid="messenger-unavailable">
							<div class="fw-semibold">Der Messenger ist momentan nicht verfügbar.</div>
							<div class="small">{loadError || 'Der Nachrichten-Endpunkt antwortet nicht.'} Deine Nachrichten gehen nicht verloren – bitte später erneut versuchen.</div>
							<button type="button" class="btn btn-sm btn-outline-secondary mt-2" onclick={() => load(selectedId)}>Erneut versuchen</button>
						</div>
					{:else}
						<div class="thread-list border rounded-3 p-2 mb-2 bg-body-tertiary" bind:this={listEl} aria-live="polite" aria-label="Nachrichten mit {selected?.partnerName}">
							{#if status === 'loading'}
								<p class="text-muted small text-center my-4" role="status">Nachrichten werden geladen…</p>
							{:else}
								{#if hasMore}
									<div class="text-center mb-2">
										<button type="button" class="btn btn-sm btn-outline-secondary" onclick={loadOlder}>Ältere Nachrichten laden</button>
									</div>
								{/if}
								{#if messages.length === 0}
									<p class="text-muted small text-center my-4">Noch keine Nachrichten. Schreibe die erste.</p>
								{/if}
							{/if}
							{#each messages as message (message.id)}
								{@const mine = message.sender === me.email}
								<div class="d-flex mb-2 {mine ? 'justify-content-end' : 'justify-content-start'}">
									<div class="bubble {mine ? 'bubble-mine' : 'bubble-other'}">
										{#if message.proposal}
											{@const sport = sportMeta(message.proposal.sportType)}
											<div class="fw-semibold">{sport.icon} Einheit vorgeschlagen (Entwurf)</div>
											<div>{message.proposal.title}</div>
											<div class="small">{sport.label} · {message.proposal.scheduledDate} · {message.proposal.durationMinutes} min{#if message.proposal.distanceKm} · {message.proposal.distanceKm} km{/if}</div>
											{#if message.proposal.description !== 'Vorschlag aus dem Messenger'}<div class="small fst-italic">«{message.proposal.description}»</div>{/if}
											<a class="btn btn-sm btn-light mt-1" href={draftHref(message.proposal)}>Als Entwurf in Einheiten öffnen</a>
										{:else}
											<div style="white-space: pre-wrap;">{message.text}</div>
										{/if}
										<div class="bubble-time">{time(message.createdAt)}</div>
									</div>
								</div>
							{/each}
						</div>

						{#if error}<div class="alert alert-danger py-2" role="alert">{error}</div>{/if}

						<form onsubmit={sendText} class="d-flex gap-2 align-items-start mb-2">
							<div class="flex-grow-1">
								<label for="messageText" class="visually-hidden">Nachricht</label>
								<textarea id="messageText" class="form-control" rows="2" maxlength={MESSAGE_MAX_LENGTH} bind:value={text} placeholder="Nachricht an {selected?.partnerName}…" disabled={sending}></textarea>
							</div>
							<button type="submit" class="btn btn-primary" disabled={!text.trim() || sending}>{sending ? 'Sendet…' : 'Senden'}</button>
						</form>
						<button type="button" class="btn btn-outline-secondary btn-sm" aria-expanded={showProposal} onclick={() => (showProposal = !showProposal)}>
							Einheit senden / als Entwurf vorschlagen
						</button>

						{#if showProposal}
							<form onsubmit={sendProposal} class="border rounded-3 p-3 mt-2">
								<div class="row g-2">
									<div class="col-md-8">
										<label for="propTitle" class="form-label">Titel</label>
										<input id="propTitle" class="form-control" maxlength="120" bind:value={proposal.title} required />
									</div>
									<div class="col-md-4">
										<label for="propSport" class="form-label">Sportart</label>
										<select id="propSport" class="form-select" bind:value={proposal.sportType}>
											<option value="SWIM">Schwimmen</option>
											<option value="BIKE">Rad</option>
											<option value="RUN">Laufen</option>
										</select>
									</div>
									<div class="col-sm-4">
										<label for="propDate" class="form-label">Datum</label>
										<input id="propDate" type="date" class="form-control" bind:value={proposal.scheduledDate} required />
									</div>
									<div class="col-sm-4">
										<label for="propDuration" class="form-label">Dauer (min)</label>
										<input id="propDuration" type="number" min="1" class="form-control" bind:value={proposal.durationMinutes} required />
									</div>
									<div class="col-sm-4">
										<label for="propDistance" class="form-label">Distanz (km)</label>
										<input id="propDistance" type="number" min="0" step="0.1" class="form-control" bind:value={proposal.distanceKm} />
									</div>
									<div class="col-12">
										<label for="propNote" class="form-label">Hinweis (optional)</label>
										<input id="propNote" class="form-control" maxlength="300" bind:value={proposal.note} />
									</div>
								</div>
								<button type="submit" class="btn btn-primary btn-sm mt-3" disabled={sending}>Entwurf senden</button>
							</form>
						{/if}
					{/if}
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.thread-list {
		max-height: 18rem;
		overflow-y: auto;
		min-height: 8rem;
	}
	.bubble {
		max-width: 85%;
		padding: 0.5rem 0.75rem;
		border-radius: 0.75rem;
		overflow-wrap: anywhere;
	}
	.bubble-mine {
		background: #0284c7;
		color: #fff;
	}
	.bubble-other {
		background: #fff;
		border: 1px solid #e2e8f0;
	}
	.bubble-time {
		font-size: 0.65rem;
		opacity: 0.7;
		margin-top: 0.15rem;
	}
</style>
