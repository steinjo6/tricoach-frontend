<script>
	import { tick } from 'svelte';
	import { renderMarkdown } from '#lib/ui-helpers.js';

	let messages = $state([
		{
			role: 'assistant',
			content:
				'Hallo! Ich bin dein TriCoach AI-Assistent. Frag mich nach deinen Workouts, Athleten oder Trainingsplänen.'
		}
	]);
	let input = $state('');
	let loading = $state(false);
	let errorMessage = $state('');
	let failedMessage = $state('');
	let chatContainer = $state(null);

	const suggestions = [
		'Welche Workouts sind aktuell gespeichert?',
		'Zeige mir alle Athleten in TriCoach.',
		'Gib mir eine kurze Übersicht über meine letzten Trainings.'
	];

	async function scrollToBottom() {
		await tick();
		if (chatContainer) {
			chatContainer.scrollTop = chatContainer.scrollHeight;
		}
	}

	async function sendMessage(customPrompt = null, isRetry = false) {
		const text = (customPrompt ?? input).trim();
		if (!text || loading) return;

		errorMessage = '';
		if (!isRetry) messages = [...messages, { role: 'user', content: text }];
		if (!customPrompt && !isRetry) input = '';
		loading = true;
		await scrollToBottom();

		try {
			const res = await fetch('/chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ message: text })
			});

			const data = await res.json();
			if (!res.ok) {
				const message = data.message || data.detail || `Anfrage fehlgeschlagen (${res.status})`;
				const requestError = new Error(message);
				requestError.retryable = res.status >= 500;
				throw requestError;
			}

			messages = [...messages, { role: 'assistant', content: data.reply }];
			failedMessage = '';
		} catch (err) {
			errorMessage = err.message || 'Verbindung zum TriCoach-Backend fehlgeschlagen.';
			failedMessage = err.retryable || err instanceof TypeError ? text : '';
		} finally {
			loading = false;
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

<div class="container py-3" style="max-width: 860px;">
	<div class="card shadow-sm border-0 d-flex flex-column" style="height: calc(100vh - 140px); min-height: 520px;">
		<div class="card-header bg-white border-bottom py-3">
			<div class="d-flex justify-content-between align-items-center">
				<div>
					<h1 class="h4 mb-1 d-flex align-items-center gap-2">
						<span>💬</span> TriCoach AI Chat
					</h1>
					<p class="text-muted small mb-0">
						Direkter Zugriff auf deine Workouts, Athletendaten und Trainingspläne
					</p>
				</div>
				<span class="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">
					AI Assistant
				</span>
			</div>
		</div>

		<div class="p-2 border-bottom bg-light d-flex flex-wrap gap-1 align-items-center">
			<span class="text-muted small me-1">Vorschläge:</span>
			{#each suggestions as suggestion}
				<button
					type="button"
					class="btn btn-sm btn-outline-secondary rounded-pill py-0 px-2"
					style="font-size: 0.78rem;"
					disabled={loading}
					onclick={() => sendMessage(suggestion)}
				>
					{suggestion}
				</button>
			{/each}
		</div>

		<div class="card-body p-3 overflow-y-auto d-flex flex-column gap-3 bg-body-tertiary" bind:this={chatContainer}>
			{#each messages as msg}
				<div class="d-flex {msg.role === 'user' ? 'justify-content-end' : 'justify-content-start'}">
					<div
						class="p-3 rounded-3 shadow-2xs {msg.role === 'user'
							? 'bg-primary text-white'
							: 'bg-white text-dark border'}"
						style="max-width: 82%; line-height: 1.5;"
					>
						<div class="small fw-bold mb-1 {msg.role === 'user' ? 'text-white-50' : 'text-muted'}" style="font-size: 0.72rem;">
							{msg.role === 'user' ? 'Du' : 'TriCoach AI'}
						</div>
						<div class="chat-bubble-content">
							{#if msg.role === 'assistant'}
								<!-- Safe rendered Markdown -->
								{@html renderMarkdown(msg.content)}
							{:else}
								<p class="mb-0" style="white-space: pre-wrap;">{msg.content}</p>
							{/if}
						</div>
					</div>
				</div>
			{/each}

			{#if loading}
				<div class="d-flex justify-content-start">
					<div class="p-3 rounded-3 bg-white border text-muted shadow-2xs d-flex align-items-center gap-2">
						<div class="spinner-border spinner-border-sm text-primary" role="status">
							<span class="visually-hidden">Laden...</span>
						</div>
						<span class="small fst-italic">TriCoach AI analysiert deine Daten...</span>
					</div>
				</div>
			{/if}
		</div>

		{#if errorMessage}
			<div class="alert alert-danger mb-0 rounded-0 border-0 border-top py-2 px-3 d-flex justify-content-between align-items-center" role="alert">
				<span class="small">⚠️ {errorMessage}</span>
				<div class="d-flex align-items-center gap-2">
					{#if failedMessage}
						<button type="button" class="btn btn-sm btn-outline-danger" disabled={loading} onclick={() => sendMessage(failedMessage, true)}>
							{loading ? 'Wird erneut versucht...' : 'Erneut versuchen'}
						</button>
					{/if}
					<button type="button" class="btn-close btn-sm" aria-label="Schliessen" onclick={() => (errorMessage = '')}></button>
				</div>
			</div>
		{/if}

		<div class="card-footer bg-white border-top p-2 p-md-3">
			<form class="d-flex gap-2 align-items-center" onsubmit={handleSubmit}>
				<textarea
					rows="2"
					class="form-control"
					bind:value={input}
					onkeydown={handleKeydown}
					placeholder="Nachricht an TriCoach senden... (Enter = Senden, Shift+Enter = neue Zeile)"
					disabled={loading}
					style="resize: none;"
				></textarea>
				<button
					type="submit"
					class="btn btn-primary d-flex align-items-center gap-1 px-3 py-2 h-100"
					disabled={loading || !input.trim()}
				>
					{#if loading}
						<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
						<span>Sendet...</span>
					{:else}
						<span>Senden</span>
						<span>➤</span>
					{/if}
				</button>
			</form>
		</div>
	</div>
</div>

<style>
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