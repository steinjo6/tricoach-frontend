<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let { proposals, loadError, isCoach, isAthlete } = $derived(data);

	function formatNum(val, decimals = 1) {
		if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
		return Number(val).toFixed(decimals);
	}

	function formatDate(val) {
		if (!val) return '-';
		try {
			const d = new Date(val);
			if (isNaN(d.getTime())) return String(val);
			return d.toLocaleDateString('de-CH', {
				day: '2-digit',
				month: '2-digit',
				year: 'numeric'
			});
		} catch {
			return String(val);
		}
	}

	function getStatusBadge(status) {
		switch (status?.toUpperCase()) {
			case 'PROPOSED':
				return { label: 'Vorgeschlagen (PROPOSED)', bg: 'bg-warning text-dark' };
			case 'APPROVED':
				return { label: 'Freigegeben (APPROVED)', bg: 'bg-primary' };
			case 'APPLIED':
				return { label: 'Angewendet (APPLIED)', bg: 'bg-success' };
			case 'REJECTED':
				return { label: 'Abgelehnt (REJECTED)', bg: 'bg-danger' };
			default:
				return { label: status || 'Unbekannt', bg: 'bg-secondary' };
		}
	}
</script>

<svelte:head>
	<title>KI-Trainingsanpassungsvorschläge | TriCoach</title>
</svelte:head>

<div class="container py-4">
	<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
		<div>
			<h1 class="h2 mb-1">🤖 KI-Trainingsanpassungsvorschläge</h1>
			<p class="text-muted mb-0">
				Übersicht über KI-generierte Anpassungsvorschläge basierend auf Feedback (Schmerz, Mental Score, Belastung).
			</p>
		</div>

		<div class="d-flex align-items-center gap-2">
			<a href="/dashboard" class="btn btn-outline-secondary">Dashboard</a>
			<a href="/workouts" class="btn btn-outline-primary">Workouts</a>
		</div>
	</div>

	{#if loadError}
		<div class="alert alert-warning" role="alert">
			{loadError}
		</div>
	{/if}

	{#if form?.message}
		<div class="alert {form?.success ? 'alert-success' : 'alert-danger'} alert-dismissible fade show" role="alert">
			{form.message}
		</div>
	{/if}

	{#if !loadError && (!proposals || proposals.length === 0)}
		<div class="card shadow-sm text-center py-5">
			<div class="card-body">
				<div class="fs-1 mb-2">🎉</div>
				<h3 class="h5">Keine Anpassungsvorschläge vorhanden</h3>
				<p class="text-muted mb-0">
					Aktuell liegen keine offenen oder archivierten KI-Anpassungsvorschläge vor.
				</p>
			</div>
		</div>
	{:else if proposals && proposals.length > 0}
		<div class="row g-4">
			{#each proposals as proposal (proposal.id || proposal._id)}
				{@const statusInfo = getStatusBadge(proposal.status)}
				{@const trigger = proposal.triggerFeedback || proposal.trigger || {}}
				{@const pain = trigger.painLevel ?? proposal.painLevel}
				{@const mental = trigger.mentalScore ?? proposal.mentalScore}
				{@const rpe = trigger.rpe ?? proposal.rpe}
				{@const hasHighPain = pain !== null && pain !== undefined && Number(pain) >= 5}

				<div class="col-12">
					<div class="card shadow-sm border-0 {hasHighPain ? 'border-start border-warning border-4' : ''}">
						<div class="card-header bg-light d-flex flex-wrap justify-content-between align-items-center gap-2">
							<div class="d-flex align-items-center gap-2">
								<span class="badge {statusInfo.bg} px-3 py-2 fs-6">
									{statusInfo.label}
								</span>
								{#if proposal.createdAt}
									<small class="text-muted">Erstellt am: {formatDate(proposal.createdAt)}</small>
								{/if}
								{#if proposal.athleteName || proposal.athleteId}
									<span class="badge bg-secondary text-light">
										Athlet: {proposal.athleteName || proposal.athleteId}
									</span>
								{/if}
							</div>

							{#if isCoach && proposal.status?.toUpperCase() === 'PROPOSED'}
								<div class="d-flex gap-2">
									<form method="POST" action="?/approve" use:enhance>
										<input type="hidden" name="proposalId" value={proposal.id || proposal._id} />
										<button type="submit" class="btn btn-success btn-sm d-flex align-items-center gap-1">
											<span>✓</span> Freigeben
										</button>
									</form>

									<form method="POST" action="?/reject" use:enhance>
										<input type="hidden" name="proposalId" value={proposal.id || proposal._id} />
										<button type="submit" class="btn btn-outline-danger btn-sm d-flex align-items-center gap-1">
											<span>✕</span> Ablehnen
										</button>
									</form>
								</div>
							{:else if !isCoach && proposal.status?.toUpperCase() === 'PROPOSED'}
								<span class="text-muted small italic">
									Wartet auf Freigabe durch den Coach
								</span>
							{/if}
						</div>

						<div class="card-body">
							<!-- Auslöser der durchgeführten Einheit -->
							<div class="p-3 mb-3 rounded bg-light-subtle border">
								<h6 class="fw-bold mb-2 text-dark">
									🎯 Auslöser (Feedback der durchgeführten Einheit)
								</h6>
								<div class="row g-2">
									<div class="col-sm-4">
										<div class="d-flex align-items-center gap-2">
											<span class="text-muted small">Schmerzwert (Pain Level):</span>
											<span class="fw-bold {hasHighPain ? 'text-danger' : 'text-dark'}">
												{formatNum(pain, 0)} / 10
												{#if hasHighPain}
													<span class="badge bg-danger ms-1">Erhöht</span>
												{/if}
											</span>
										</div>
									</div>
									<div class="col-sm-4">
										<div class="d-flex align-items-center gap-2">
											<span class="text-muted small">Mental Score:</span>
											<span class="fw-bold text-dark">
												{mental !== null && mental !== undefined ? `${formatNum(mental, 0)} / 10` : '-'}
											</span>
										</div>
									</div>
									<div class="col-sm-4">
										<div class="d-flex align-items-center gap-2">
											<span class="text-muted small">Belastung (RPE):</span>
											<span class="fw-bold text-dark">
												{rpe !== null && rpe !== undefined ? `${formatNum(rpe, 0)} / 10` : '-'}
											</span>
										</div>
									</div>
									{#if trigger.comment || trigger.feedbackComment || proposal.feedbackComment}
										<div class="col-12 mt-2">
											<div class="text-muted small fst-italic">
												"{trigger.comment || trigger.feedbackComment || proposal.feedbackComment}"
											</div>
										</div>
									{/if}
								</div>
							</div>

							<!-- Begründung der KI -->
							{#if proposal.reason || proposal.description || proposal.justification}
								<div class="mb-3">
									<h6 class="fw-bold mb-1 text-primary">💡 KI-Analyse &amp; Begründung:</h6>
									<p class="mb-0 text-secondary">
										{proposal.reason || proposal.description || proposal.justification}
									</p>
								</div>
							{/if}

							<!-- Vorher / Nachher Vergleich -->
							<h6 class="fw-bold mb-2 text-dark">⚖️ Vorher / Nachher-Vergleich</h6>
							<div class="row g-3">
								<!-- Ursprünglicher Plan -->
								<div class="col-md-6">
									<div class="card h-100 bg-light border">
										<div class="card-header bg-secondary-subtle py-2">
											<span class="fw-bold text-secondary">⏮️ Ursprüngliches Workout (Vorher)</span>
										</div>
										<div class="card-body py-2">
											{#if proposal.originalWorkout || proposal.beforeWorkout}
												{@const orig = proposal.originalWorkout || proposal.beforeWorkout}
												<div class="fw-bold fs-6">{orig.title || orig.sportType || 'Workout'}</div>
												<div class="small text-muted mb-2">Sportart: {orig.sportType || '-'}</div>
												<ul class="list-unstyled small mb-0">
													<li><strong>Datum:</strong> {formatDate(orig.scheduledDate)}</li>
													<li><strong>Dauer:</strong> {orig.durationMinutes ? `${orig.durationMinutes} min` : '-'}</li>
													<li><strong>Distanz:</strong> {orig.distanceKm ? `${orig.distanceKm} km` : '-'}</li>
													{#if orig.description}
														<li class="mt-1 text-muted"><em>{orig.description}</em></li>
													{/if}
												</ul>
											{:else}
												<ul class="list-unstyled small mb-0">
													<li><strong>Titel:</strong> {proposal.originalTitle || proposal.workoutTitle || '-'}</li>
													<li><strong>Dauer:</strong> {proposal.originalDurationMinutes ? `${proposal.originalDurationMinutes} min` : '-'}</li>
													<li><strong>Distanz:</strong> {proposal.originalDistanceKm ? `${proposal.originalDistanceKm} km` : '-'}</li>
													<li><strong>Intensität:</strong> {proposal.originalIntensity || '-'}</li>
												</ul>
											{/if}
										</div>
									</div>
								</div>

								<!-- Vorgeschlagene Anpassung -->
								<div class="col-md-6">
									<div class="card h-100 border-primary bg-primary-subtle bg-opacity-10">
										<div class="card-header bg-primary text-white py-2">
											<span class="fw-bold">⏭️ Angepasstes Workout (Nachher)</span>
										</div>
										<div class="card-body py-2">
											{#if proposal.adaptedWorkout || proposal.afterWorkout || proposal.proposedWorkout}
												{@const adapt = proposal.adaptedWorkout || proposal.afterWorkout || proposal.proposedWorkout}
												<div class="fw-bold fs-6 text-primary">{adapt.title || adapt.sportType || 'Angepasstes Workout'}</div>
												<div class="small text-muted mb-2">Sportart: {adapt.sportType || '-'}</div>
												<ul class="list-unstyled small mb-0">
													<li><strong>Datum:</strong> {formatDate(adapt.scheduledDate)}</li>
													<li><strong>Dauer:</strong> {adapt.durationMinutes ? `${adapt.durationMinutes} min` : '-'}</li>
													<li><strong>Distanz:</strong> {adapt.distanceKm ? `${adapt.distanceKm} km` : '-'}</li>
													{#if adapt.description}
														<li class="mt-1 text-dark"><em>{adapt.description}</em></li>
													{/if}
												</ul>
											{:else}
												<ul class="list-unstyled small mb-0">
													<li><strong>Titel:</strong> {proposal.adaptedTitle || proposal.proposedTitle || '-'}</li>
													<li><strong>Dauer:</strong> {proposal.adaptedDurationMinutes ?? proposal.proposedDurationMinutes ?? '-'} {proposal.adaptedDurationMinutes || proposal.proposedDurationMinutes ? 'min' : ''}</li>
													<li><strong>Distanz:</strong> {proposal.adaptedDistanceKm ?? proposal.proposedDistanceKm ?? '-'} {proposal.adaptedDistanceKm || proposal.proposedDistanceKm ? 'km' : ''}</li>
													<li><strong>Intensität:</strong> {proposal.adaptedIntensity || proposal.proposedIntensity || '-'}</li>
													{#if proposal.proposedChanges}
														<li class="mt-1 text-primary"><strong>Änderungen:</strong> {proposal.proposedChanges}</li>
													{/if}
												</ul>
											{/if}
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
