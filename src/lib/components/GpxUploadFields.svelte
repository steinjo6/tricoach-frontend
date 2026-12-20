<script>
	import { MAX_GPX_BYTES, checkGpxXml, validateGpxFile } from '#lib/gpx.js';

	/**
	 * Datei- und Feedback-Felder für den GPX-Upload (geplante und spontane Einheit).
	 * `ready` ist erst wahr, wenn eine gültige GPX-Datei gewählt wurde; das Formular bleibt sonst gesperrt.
	 */
	let { idPrefix = 'gpx', ready = $bindable(false), fileName = $bindable(''), includeFeedback = true } = $props();

	let problem = $state('');
	let checking = $state(false);

	async function onChange(event) {
		const file = event.currentTarget.files?.[0] ?? null;
		ready = false;
		problem = '';
		fileName = file?.name ?? '';
		if (!file) return;

		const fileProblem = validateGpxFile(file);
		if (fileProblem) {
			problem = fileProblem;
			return;
		}
		checking = true;
		try {
			const xmlProblem = checkGpxXml(await file.text());
			if (xmlProblem) problem = xmlProblem;
			else ready = true;
		} catch {
			problem = 'Die Datei konnte nicht gelesen werden.';
		} finally {
			checking = false;
		}
	}
</script>

<label for="{idPrefix}File" class="form-label">GPX-Datei (.gpx, max. {MAX_GPX_BYTES / 1024 / 1024} MB) <span class="text-danger">*</span></label>
<input
	id="{idPrefix}File"
	name="file"
	type="file"
	class="form-control"
	accept=".gpx,application/gpx+xml,application/xml,text/xml"
	onchange={onChange}
	required
/>
{#if problem}<div class="text-danger small mt-1" role="alert">{problem}</div>{/if}
{#if checking}<div class="text-muted small mt-1" role="status">Datei wird geprüft…</div>{/if}

{#if includeFeedback}
<details class="mt-3">
	<summary class="small fw-semibold" style="cursor: pointer;">Feedback zur Einheit (optional)</summary>
	<div class="row g-2 mt-1">
		<div class="col-sm-4">
			<label for="{idPrefix}Rpe" class="form-label">RPE (1–10)</label>
			<input id="{idPrefix}Rpe" name="rpe" type="number" min="1" max="10" step="1" class="form-control" placeholder="optional" />
		</div>
		<div class="col-sm-4">
			<label for="{idPrefix}Pain" class="form-label">Schmerz (0–10)</label>
			<input id="{idPrefix}Pain" name="painLevel" type="number" min="0" max="10" step="1" class="form-control" placeholder="optional" />
		</div>
		<div class="col-sm-4">
			<label for="{idPrefix}Mental" class="form-label">Mental (1–5)</label>
			<select id="{idPrefix}Mental" name="mentalScore" class="form-select">
				<option value="">optional</option>
				<option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option>
			</select>
		</div>
		<div class="col-12">
			<label for="{idPrefix}Comment" class="form-label">Kommentar</label>
			<textarea id="{idPrefix}Comment" name="feedbackComment" rows="2" maxlength="2000" class="form-control"></textarea>
		</div>
	</div>
</details>
{/if}
