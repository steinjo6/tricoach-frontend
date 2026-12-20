<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { actionUrl } from '#lib/form-action.js';
	import { guardedEnhance } from '#lib/form-submit.js';
	import { DISTANCE_LABELS, NEW_RACE_ID, sortRaces, tomorrowIso } from '#lib/races.js';

	/**
	 * Wettkampf-Dialog im selben Muster wie der Einheiten-Dialog: Erstellen, Bearbeiten und Löschen
	 * per Form-Action der Dashboard-Seite (`?/createRace`, `?/updateRace`, `?/deleteRace`).
	 */
	let { races = [], athletes = [], isCoach = false, initialRaceId = '', onclose } = $props();

	let sorted = $derived(sortRaces(races));
	let selectedId = $state(untrack(() => (initialRaceId && races.some((race) => race.id === initialRaceId) ? initialRaceId : NEW_RACE_ID)));
	// Wurde der gewählte Wettkampf gelöscht, fällt die Auswahl auf «Neu» zurück
	let race = $derived(sorted.find((item) => item.id === selectedId) ?? null);
	let creating = $derived(race === null);
	let confirmDelete = $state(false);
	let error = $state('');

	function submitHandler({ keepOpen = false } = {}) {
		return guardedEnhance(
			async ({ result, update }) => {
				if (result.type === 'success') {
					await update({ reset: false });
					confirmDelete = false;
					if (!keepOpen) onclose();
				} else if (result.type === 'failure') {
					error = result.data?.message || 'Aktion fehlgeschlagen. Bitte erneut versuchen.';
				} else {
					await update();
				}
			},
			() => (error = '')
		);
	}

	function select(event) {
		selectedId = event.currentTarget.value;
		confirmDelete = false;
		error = '';
	}

	function onKeydown(event) {
		if (event.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="modal d-block race-modal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="race-modal-title">
	<div class="modal-dialog modal-dialog-scrollable">
		<div class="modal-content">
			<div class="modal-header">
				<h2 class="modal-title h5" id="race-modal-title">
					<span aria-hidden="true">🏁</span>
					{creating ? 'Neuen Zielwettkampf anlegen' : 'Zielwettkampf bearbeiten'}
				</h2>
				<button type="button" class="btn-close" aria-label="Schliessen" onclick={onclose}></button>
			</div>

			<div class="modal-body">
				{#if sorted.length > 0}
					<div class="mb-3">
						<label for="raceSelect" class="form-label">Wettkampf</label>
						<select id="raceSelect" class="form-select" value={selectedId} onchange={select}>
							{#each sorted as item (item.id)}
								<option value={item.id}>{item.raceDate} · {item.name}</option>
							{/each}
							<option value={NEW_RACE_ID}>＋ Neuer Zielwettkampf</option>
						</select>
					</div>
				{/if}

				{#if error}<div class="alert alert-danger py-2" role="alert">{error}</div>{/if}

				{#if confirmDelete && race}
					<form method="POST" action={actionUrl('deleteRace', page.url.searchParams)} use:enhance={submitHandler()}>
						<input type="hidden" name="raceId" value={race.id} />
						<p class="mb-1">Möchtest du den Zielwettkampf <strong>{race.name}</strong> ({race.raceDate}) wirklich löschen?</p>
						<p class="text-muted small">Hinweis: Verknüpfte Einheiten blockieren das Löschen (HTTP 409).</p>
						<div class="d-flex gap-2">
							<button type="button" class="btn btn-secondary" onclick={() => (confirmDelete = false)}>Abbrechen</button>
							<button type="submit" class="btn btn-danger" data-loading-text="Wird gelöscht...">Endgültig löschen</button>
						</div>
					</form>
				{:else}
					{#key selectedId}
						<form
							method="POST"
							action={actionUrl(creating ? 'createRace' : 'updateRace', page.url.searchParams)}
							use:enhance={submitHandler()}
							aria-label={creating ? 'Zielwettkampf anlegen' : 'Zielwettkampf bearbeiten'}
						>
							{#if race}<input type="hidden" name="raceId" value={race.id} />{/if}
							<div class="mb-3">
								<label for="raceName" class="form-label">Name</label>
								<input id="raceName" name="name" class="form-control" maxlength="200" value={race?.name ?? ''} placeholder="z. B. Zürich Triathlon 2027" required />
							</div>
							<div class="mb-3">
								<label for="raceDate" class="form-label">Wettkampfdatum</label>
								<input id="raceDate" name="raceDate" type="date" class="form-control" min={creating ? tomorrowIso() : undefined} value={race?.raceDate ?? tomorrowIso()} required />
								{#if creating}<div class="form-text">Muss bei der Neuanlage in der Zukunft liegen.</div>{/if}
							</div>
							<div class="mb-3">
								<label for="raceDistance" class="form-label">Distanztyp</label>
								<select id="raceDistance" name="distanceType" class="form-select" required>
									{#each Object.entries(DISTANCE_LABELS) as [value, label]}
										<option {value} selected={(race?.distanceType ?? 'OLYMPIC') === value}>{label}</option>
									{/each}
								</select>
							</div>
							{#if isCoach}
								<div class="mb-3">
									<label for="raceAthlete" class="form-label">Athlet</label>
									<select id="raceAthlete" name="athleteId" class="form-select" required>
										<option value="">-- Athlet wählen --</option>
										{#each athletes as athlete}
											<option value={athlete.id} selected={athlete.id === (race?.athleteId ?? athletes[0]?.id)}>{athlete.name} ({athlete.email})</option>
										{/each}
									</select>
								</div>
							{/if}
							<div class="d-flex flex-wrap gap-2">
								<button type="submit" class="btn btn-primary" data-loading-text="Wird gespeichert...">
									{creating ? 'Zielwettkampf speichern' : 'Änderungen speichern'}
								</button>
								{#if race}
									<button type="button" class="btn btn-outline-danger" onclick={() => (confirmDelete = true)}>Löschen</button>
								{/if}
							</div>
						</form>
					{/key}
				{/if}
			</div>

			<div class="modal-footer">
				<button type="button" class="btn btn-secondary" onclick={onclose}>Schliessen</button>
			</div>
		</div>
	</div>
</div>

<style>
	.race-modal {
		background-color: rgba(15, 23, 42, 0.55);
		overflow-y: auto;
	}
</style>
