<script>
	import { tick, untrack } from 'svelte';
	import { buildDraftQuery, sportMeta } from '#lib/workout-view.js';
	import {
		MESSAGE_MAX_LENGTH,
		appendMessage,
		createTextMessage,
		createWorkoutProposal,
		loadThread,
		saveThread,
		threadKey
	} from '#lib/messenger.js';

	/** @type {{ threads: Array<object>, me: { email: string }, isCoach: boolean, initialThreadId?: string }} */
	let { threads, me, isCoach, initialThreadId = '' } = $props();

	let preferredId = $state(untrack(() => initialThreadId));
	let messages = $state([]);
	let text = $state('');
	let error = $state('');
	let storageWarning = $state('');
	let showProposal = $state(false);
	let proposal = $state({ title: '', sportType: 'RUN', scheduledDate: '', durationMinutes: 60, distanceKm: '', note: '' });
	let listEl = $state(null);

	// Auswahl bleibt gültig, auch wenn Threads erst nach dem Annehmen einer Anfrage erscheinen
	let selectedId = $derived(threads.some((item) => item.id === preferredId) ? preferredId : (threads[0]?.id ?? ''));
	let selected = $derived(threads.find((item) => item.id === selectedId) ?? null);

	$effect(() => {
		// Thread-Wechsel: gespeicherte Nachrichten (nur dieser Browser) laden
		const id = selectedId;
		messages = id ? loadThread(globalThis.localStorage, threadKey(id)) : [];
		void scrollDown();
	});

	async function scrollDown() {
		await tick();
		if (listEl) listEl.scrollTop = listEl.scrollHeight;
	}

	function commit(message) {
		const next = appendMessage(messages, message);
		if (!saveThread(globalThis.localStorage, threadKey(selectedId), next)) {
			storageWarning = 'Der Browser-Speicher ist voll oder nicht verfügbar – die Nachricht wird nur bis zum Neuladen angezeigt.';
		} else {
			storageWarning = '';
		}
		messages = next;
		void scrollDown();
	}

	function sendText(event) {
		event.preventDefault();
		const result = createTextMessage(text, me.email);
		if ('error' in result) {
			error = result.error;
			return;
		}
		error = '';
		text = '';
		commit(result.message);
	}

	function sendProposal(event) {
		event.preventDefault();
		const result = createWorkoutProposal(proposal, me.email);
		if ('error' in result) {
			error = result.error;
			return;
		}
		error = '';
		commit(result.message);
		proposal = { title: '', sportType: 'RUN', scheduledDate: '', durationMinutes: 60, distanceKm: '', note: '' };
		showProposal = false;
	}

	function draftHref(message) {
		const draft = { ...message.workout, description: message.text || 'Vorschlag aus dem Messenger' };
		const base = isCoach ? { scope: 'ATHLETES', ...(selected?.partnerAthleteId ? { athleteId: selected.partnerAthleteId } : {}) } : { scope: 'OWN' };
		return `/workouts?${buildDraftQuery(draft, base)}`;
	}

	function time(value) {
		return new Date(value).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' });
	}
</script>

<section class="card shadow-sm mb-4" aria-labelledby="messenger-title">
	<div class="card-header bg-transparent">
		<h2 id="messenger-title" class="h5 mb-0">Messenger</h2>
	</div>
	<div class="card-body">
		<div class="alert alert-info py-2 small" role="note">
			<strong>Lokaler Fallback:</strong> Das Backend besitzt noch keinen Chat-Endpunkt. Nachrichten und Einheiten-Entwürfe werden nur in diesem Browser gespeichert und
			nicht an die Gegenseite übertragen. Die Entwürfe lassen sich per Klick ins Planungsformular übernehmen.
		</div>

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
					<div class="thread-list border rounded-3 p-2 mb-2 bg-body-tertiary" bind:this={listEl} aria-live="polite" aria-label="Nachrichten mit {selected?.partnerName}">
						{#if messages.length === 0}
							<p class="text-muted small text-center my-4">Noch keine Nachrichten. Schreibe die erste.</p>
						{/if}
						{#each messages as message (message.id)}
							{@const mine = message.sender === me.email}
							<div class="d-flex mb-2 {mine ? 'justify-content-end' : 'justify-content-start'}">
								<div class="bubble {mine ? 'bubble-mine' : 'bubble-other'}">
									{#if message.type === 'workout'}
										{@const sport = sportMeta(message.workout.sportType)}
										<div class="fw-semibold">{sport.icon} Einheit vorgeschlagen (Entwurf)</div>
										<div>{message.workout.title}</div>
										<div class="small">{sport.label} · {message.workout.scheduledDate} · {message.workout.durationMinutes} min{#if message.workout.distanceKm} · {message.workout.distanceKm} km{/if}</div>
										{#if message.text}<div class="small fst-italic">«{message.text}»</div>{/if}
										<a class="btn btn-sm btn-light mt-1" href={draftHref(message)}>Als Entwurf in Einheiten öffnen</a>
									{:else}
										<div style="white-space: pre-wrap;">{message.text}</div>
									{/if}
									<div class="bubble-time">{time(message.createdAt)}</div>
								</div>
							</div>
						{/each}
					</div>

					{#if error}<div class="alert alert-danger py-2" role="alert">{error}</div>{/if}
					{#if storageWarning}<div class="alert alert-warning py-2 small" role="status">{storageWarning}</div>{/if}

					<form onsubmit={sendText} class="d-flex gap-2 align-items-start mb-2">
						<div class="flex-grow-1">
							<label for="messageText" class="visually-hidden">Nachricht</label>
							<textarea id="messageText" class="form-control" rows="2" maxlength={MESSAGE_MAX_LENGTH} bind:value={text} placeholder="Nachricht an {selected?.partnerName}…"></textarea>
						</div>
						<button type="submit" class="btn btn-primary" disabled={!text.trim()}>Senden</button>
					</form>
					<button type="button" class="btn btn-outline-secondary btn-sm" aria-expanded={showProposal} onclick={() => (showProposal = !showProposal)}>
						Einheit senden / als Entwurf vorschlagen
					</button>

					{#if showProposal}
						<form onsubmit={sendProposal} class="border rounded-3 p-3 mt-2">
							<div class="row g-2">
								<div class="col-md-8">
									<label for="propTitle" class="form-label">Titel</label>
									<input id="propTitle" class="form-control" bind:value={proposal.title} required />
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
							<button type="submit" class="btn btn-primary btn-sm mt-3">Entwurf senden</button>
						</form>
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
