<script>
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import { guardedEnhance } from '#lib/form-submit.js';
	import GpxUploadFields from '#lib/components/GpxUploadFields.svelte';

	/**
	 * Das Backend legt die spontane Einheit direkt aus der GPX-Datei an (`POST /api/workout/me/gpx`).
	 */
	let { onclose } = $props();

	let ready = $state(false);
	let error = $state('');

	const submitHandler = guardedEnhance(
		async ({ result, update }) => {
			if (result.type === 'success') {
				await update({ reset: false });
				onclose();
			} else if (result.type === 'failure') {
				error = result.data?.message || 'Upload fehlgeschlagen. Bitte erneut versuchen.';
			} else {
				await update();
			}
		},
		() => (error = '')
	);

	function onKeydown(event) {
		if (event.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="modal d-block spontaneous-modal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="spontaneous-title">
	<div class="modal-dialog modal-dialog-scrollable">
		<div class="modal-content">
			<div class="modal-header">
				<h2 class="modal-title h5" id="spontaneous-title">Spontane Einheit / GPX hochladen</h2>
				<button type="button" class="btn-close" aria-label="Schliessen" onclick={onclose}></button>
			</div>
			<form method="POST" action={actionUrl('uploadSpontaneousGpx', page.url.searchParams)} enctype="multipart/form-data" use:enhance={submitHandler}>
				<div class="modal-body">
					<p class="text-muted small">Lade die GPX-Datei hoch – das Backend erstellt die spontane Einheit daraus und sie erscheint danach im Kalender und unter «Einheiten».</p>
					{#if error}<div class="alert alert-danger py-2" role="alert">{error}</div>{/if}
					<div class="mb-3">
						<label for="spontSport" class="form-label">Sportart (falls nicht in der GPX-Datei erkannt)</label>
						<select id="spontSport" name="sportType" class="form-select">
							<option value="">Aus GPX-Datei übernehmen</option>
							<option value="RUN">Laufen</option>
							<option value="BIKE">Rad</option>
							<option value="SWIM">Schwimmen</option>
						</select>
					</div>
					<GpxUploadFields idPrefix="spont" bind:ready includeFeedback={false} />
				</div>
				<div class="modal-footer">
					<button type="button" class="btn btn-secondary" onclick={onclose}>Abbrechen</button>
					<button type="submit" class="btn btn-primary" disabled={!ready} data-loading-text="Wird hochgeladen...">GPX hochladen &amp; Einheit anlegen</button>
				</div>
			</form>
		</div>
	</div>
</div>

<style>
	.spontaneous-modal {
		background-color: rgba(15, 23, 42, 0.55);
		overflow-y: auto;
	}
</style>
