<script>
	import { onDestroy, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { buildDiagnostics, createWorkoutFromDraft, manualRetryDelayMs, requestChatReply, suggestChatActions } from '#lib/chat.js';
	import { LOGIN_EXPIRED_URL } from '#lib/http-client.js';
	import { renderMarkdown } from '#lib/ui-helpers.js';

	let messages = $state([
		{
			role: 'assistant',
			content:
				'Hallo! Ich bin dein TriCoach-KI-Assistent. Frag mich nach deinen Einheiten, Athleten oder lass dir Trainingspläne vorschlagen und anpassen.'
		}
	]);
	let input = $state('');
	let loading = $state(false);
	let retryNotice = $state('');
	let error = $state(null); // { message, status, diagnostics, retryText }
	let failureCount = $state(0);
	let retryWait = $state(0);
	let chatContainer = $state(null);
	let sending = false; // synchroner Schutz gegen Doppel-Sendungen vor dem nächsten Render
	let countdown = null;
	let creatingWorkout = $state(false);
	let createError = $state('');

	let lastAssistantIndex = $derived(messages.findLastIndex((message, index) => index > 0 && message.role === 'assistant'));

	function actionsFor(index) {
		if (index !== lastAssistantIndex || loading) return [];
		const previousUser = messages.slice(0, index).findLast((message) => message.role === 'user')?.content ?? '';
		return suggestChatActions(messages[index].content, previousUser);
	}

	async function createWorkout(action) {
		if (creatingWorkout) return;
		creatingWorkout = true;
		createError = '';
		try {
			const result = await createWorkoutFromDraft(action.draft);
			if (result.ok) {
				// Einheiten-Ansicht mit frisch geladenen Daten öffnen; dort erscheint die Einheit samt Beschreibung
				await goto('/workouts?scope=OWN');
			} else if (result.unauthorized) {
				await goto(LOGIN_EXPIRED_URL);
			} else {
				createError = result.message;
			}
		} finally {
			creatingWorkout = false;
		}
	}

	async function scrollToBottom() {
		await tick();
		if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight;
	}

	function startCountdown(seconds) {
		clearInterval(countdown);
		retryWait = seconds;
		if (seconds <= 0) return;
		countdown = setInterval(() => {
			retryWait -= 1;
			if (retryWait <= 0) clearInterval(countdown);
		}, 1000);
	}

	onDestroy(() => clearInterval(countdown));

	async function sendMessage(customPrompt = null, isRetry = false) {
		const text = (customPrompt ?? input).trim();
		if (!text || loading || sending || (isRetry && retryWait > 0)) return;
		sending = true;
		loading = true;

		error = null;
		retryNotice = '';
		if (!isRetry) messages = [...messages, { role: 'user', content: text }];
		if (customPrompt === null && !isRetry) input = '';
		await scrollToBottom();

		try {
			const result = await requestChatReply(text, {
				onRetry: (attempt) => (retryNotice = `Verbindung unterbrochen – neuer Versuch ${attempt}…`)
			});
			if (result.ok) {
				messages = [...messages, { role: 'assistant', content: result.reply }];
				failureCount = 0;
			} else {
				failureCount += 1;
				error = {
					message: result.error.message,
					status: result.error.status,
					diagnostics: buildDiagnostics(result.error),
					retryText: text
				};
				startCountdown(Math.ceil(manualRetryDelayMs(failureCount) / 1000));
				if (result.error.status === 401) await goto(LOGIN_EXPIRED_URL);
			}
		} finally {
			loading = false;
			sending = false;
			retryNotice = '';
			await scrollToBottom();
		}
	}

	function handleSubmit(event) {
		event.preventDefault();
		sendMessage();
	}

	function handleKeydown(event) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			sendMessage();
		}
	}
</script>

<svelte:head>
	<title>KI-Chat | TriCoach</title>
</svelte:head>

<div class="container-fluid px-0 py-2 chat-wrap">
	<div class="card shadow-sm border-0 d-flex flex-column chat-card">
		<div class="card-header bg-white border-bottom py-3">
			<div class="d-flex justify-content-between align-items-center gap-2">
				<div>
					<h1 class="h4 mb-1 d-flex align-items-center gap-2"><span aria-hidden="true">💬</span> TriCoach KI-Chat</h1>
					<p class="text-muted small mb-0">Trainingspläne erstellen und anpassen, Einheiten und Athleten abfragen.</p>
				</div>
				<span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 d-none d-sm-inline">KI-Assistent</span>
			</div>
		</div>

		<div class="card-body p-3 overflow-y-auto d-flex flex-column gap-3 bg-body-tertiary" bind:this={chatContainer} aria-live="polite">
			{#each messages as msg, index}
				<div class="d-flex {msg.role === 'user' ? 'justify-content-end' : 'justify-content-start'}">
					<div class="p-3 rounded-3 shadow-2xs bubble {msg.role === 'user' ? 'bg-primary text-white' : 'bg-white text-dark border'}">
						<div class="small fw-bold mb-1 {msg.role === 'user' ? 'text-white-50' : 'text-muted'}" style="font-size: 0.72rem;">
							{msg.role === 'user' ? 'Du' : 'TriCoach KI'}
						</div>
						<div class="chat-bubble-content">
							{#if msg.role === 'assistant'}
								<!-- Safe rendered Markdown -->
								{@html renderMarkdown(msg.content)}
							{:else}
								<p class="mb-0" style="white-space: pre-wrap;">{msg.content}</p>
							{/if}
						</div>
						{#if msg.role === 'assistant'}
							{@const actions = actionsFor(index)}
							{#if actions.length > 0}
								<div class="d-flex flex-wrap gap-2 mt-2" aria-label="Aktionen">
									{#each actions as action (action.id)}
										{#if action.draft}
											<button type="button" class="btn btn-sm btn-primary rounded-pill" disabled={loading || creatingWorkout} onclick={() => createWorkout(action)}>{creatingWorkout ? 'Wird erstellt…' : action.label}</button>
										{:else if action.href}
											<a class="btn btn-sm btn-outline-primary rounded-pill" href={action.href}>{action.label}</a>
										{:else}
											<button type="button" class="btn btn-sm btn-outline-secondary rounded-pill" disabled={loading} onclick={() => sendMessage(action.prompt)}>{action.label}</button>
										{/if}
									{/each}
								</div>
							{/if}
						{/if}
					</div>
				</div>
			{/each}

			{#if loading}
				<div class="d-flex justify-content-start">
					<div class="p-3 rounded-3 bg-white border text-muted shadow-2xs d-flex align-items-center gap-2" role="status">
						<div class="spinner-border spinner-border-sm text-primary" aria-hidden="true"></div>
						<span class="small fst-italic">{retryNotice || 'TriCoach KI analysiert deine Daten…'}</span>
					</div>
				</div>
			{/if}
		</div>

		{#if createError}
			<div class="alert alert-danger mb-0 rounded-0 border-0 border-top py-2 px-3 small" role="alert" data-testid="create-error">⚠️ {createError}</div>
		{/if}

		{#if error}
			<div class="alert alert-danger mb-0 rounded-0 border-0 border-top py-2 px-3" role="alert">
				<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
					<span class="small">⚠️ {error.message}</span>
					<div class="d-flex align-items-center gap-2">
						<button type="button" class="btn btn-sm btn-outline-danger" disabled={loading || retryWait > 0} onclick={() => sendMessage(error.retryText, true)}>
							{loading ? 'Wird erneut versucht…' : retryWait > 0 ? `Erneut versuchen (${retryWait} s)` : 'Erneut versuchen'}
						</button>
						<button type="button" class="btn-close btn-sm" aria-label="Schliessen" onclick={() => (error = null)}></button>
					</div>
				</div>
				<details class="mt-2 small">
					<summary>Technische Details</summary>
					<dl class="row mb-0 mt-1">
						<dt class="col-sm-3">Statuscode</dt>
						<dd class="col-sm-9">{error.diagnostics.status === 0 ? '0 (keine Verbindung)' : error.diagnostics.status}</dd>
						<dt class="col-sm-3">Zeitstempel</dt>
						<dd class="col-sm-9">{error.diagnostics.timestamp}</dd>
						{#if error.diagnostics.title}
							<dt class="col-sm-3">Titel</dt>
							<dd class="col-sm-9">{error.diagnostics.title}</dd>
						{/if}
						<dt class="col-sm-3">Detail</dt>
						<dd class="col-sm-9 mb-0 text-break">{error.diagnostics.detail || 'Keine weiteren Angaben vom Server.'}</dd>
					</dl>
				</details>
			</div>
		{/if}

		<div class="card-footer bg-white border-top p-2 p-md-3">
			<form class="d-flex gap-2 align-items-stretch" onsubmit={handleSubmit}>
				<label for="chatInput" class="visually-hidden">Nachricht</label>
				<textarea
					id="chatInput"
					rows="2"
					class="form-control"
					bind:value={input}
					onkeydown={handleKeydown}
					placeholder="Nachricht an TriCoach… (Enter = Senden, Shift+Enter = neue Zeile)"
					disabled={loading}
					style="resize: none;"
				></textarea>
				<button type="submit" class="btn btn-primary d-flex align-items-center gap-1 px-3" disabled={loading || !input.trim()}>
					{#if loading}
						<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
						<span>Sendet…</span>
					{:else}
						<span>Senden</span>
						<span aria-hidden="true">➤</span>
					{/if}
				</button>
			</form>
		</div>
	</div>
</div>

<style>
	.chat-wrap {
		max-width: 860px;
		margin: 0 auto;
	}
	.chat-card {
		height: calc(100vh - 140px);
		min-height: 520px;
	}
	.bubble {
		max-width: 88%;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	:global(.chat-bubble-content p:last-child) {
		margin-bottom: 0;
	}
	:global(.chat-bubble-content ul) {
		margin-bottom: 0.5rem;
	}
	:global(.chat-bubble-content pre) {
		margin-top: 0.25rem;
		margin-bottom: 0.25rem;
	}
</style>
