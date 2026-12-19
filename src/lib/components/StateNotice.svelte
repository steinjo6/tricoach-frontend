<script>
	import { describeHttpStatus } from '#lib/http-status.js';

	/**
	 * Einheitlicher Empty-/Loading-/Error-Zustand.
	 * kind: 'empty' | 'loading' | 'error'
	 */
	let { kind = 'empty', status = null, message = '', title = '', actionHref = '', actionLabel = '', children } = $props();
	let described = $derived(kind === 'error' ? describeHttpStatus(status) : null);
</script>

{#if kind === 'loading'}
	<div class="d-flex align-items-center justify-content-center gap-2 text-muted py-4" role="status">
		<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
		<span>{message || 'Wird geladen…'}</span>
	</div>
{:else if kind === 'error'}
	<div class="alert alert-{described.tone} d-flex flex-wrap justify-content-between align-items-center gap-2" role="alert">
		<div>
			<strong>{title || described.title}{#if described.status} ({described.status}){/if}</strong>
			<div class="small">{message || described.hint}</div>
		</div>
		{#if actionHref}
			<a class="btn btn-sm btn-outline-dark" href={actionHref}>{actionLabel || 'Erneut laden'}</a>
		{/if}
	</div>
{:else}
	<div class="state-empty text-center text-muted py-4 px-3 border rounded-3 bg-light">
		{#if title}<div class="fw-semibold text-body mb-1">{title}</div>{/if}
		<div class="small">{message}</div>
		{#if children}<div class="mt-2">{@render children()}</div>{/if}
		{#if actionHref}
			<a class="btn btn-sm btn-primary mt-2" href={actionHref}>{actionLabel}</a>
		{/if}
	</div>
{/if}
