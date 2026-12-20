<script>
	import { WEEKDAY_SHORT, buildMonthGrid } from '#lib/calendar.js';
	import { sportMeta } from '#lib/workout-view.js';

	let { monthRange, workouts = [], completedByWorkoutId = {}, races = [], onselect, onselectrace = () => {} } = $props();

	let weeks = $derived(
		buildMonthGrid({ month: monthRange.month, workouts, completedByWorkoutId, races })
	);

	function chipTitle(entry) {
		if (entry.kind === 'race') return `Wettkampf: ${entry.title}`;
		const status = entry.kind === 'completed' ? 'abgeschlossen' : 'geplant';
		return `${sportMeta(entry.sportType).label}: ${entry.title} (${status})`;
	}
</script>

<div class="month-calendar" role="grid" aria-label="Monatskalender {monthRange.label}">
	<div class="month-row month-head" role="row">
		{#each WEEKDAY_SHORT as name}
			<div class="month-headcell" role="columnheader">{name}</div>
		{/each}
	</div>
	{#each weeks as week}
		<div class="month-row" role="row">
			{#each week as day}
				<div
					class="month-cell"
					class:outside={!day.inMonth}
					class:today={day.isToday}
					class:race-day={day.isRaceDay}
					role="gridcell"
					aria-label={day.dateStr}
					aria-current={day.isToday ? 'date' : undefined}
				>
					<div class="day-number">{day.day}</div>
					<div class="entries">
						{#each day.entries as entry (entry.kind + entry.id)}
							{#if entry.kind === 'race'}
								<button type="button" class="chip chip-race" title={chipTitle(entry)} aria-label={chipTitle(entry)} onclick={() => onselectrace(entry.id)}>
									<span aria-hidden="true">🏁</span><span class="chip-text">{entry.title}</span>
								</button>
							{:else}
								{@const sport = sportMeta(entry.sportType)}
								<button
									type="button"
									class="chip chip-{entry.kind}"
									style="--sport: {sport.color}; --sport-soft: {sport.soft};"
									title={chipTitle(entry)}
									aria-label={chipTitle(entry)}
									onclick={() => onselect(entry.id)}
								>
									<span aria-hidden="true">{entry.kind === 'completed' ? '✓' : sport.icon}</span>
									<span class="chip-text">{entry.title}</span>
								</button>
							{/if}
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/each}
</div>

<div class="d-flex flex-wrap gap-3 small mt-3 text-muted" aria-label="Legende">
	<span><span class="legend legend-planned"></span> Geplant</span>
	<span><span class="legend legend-completed"></span> Abgeschlossen ✓</span>
	<span><span class="legend legend-race"></span> Wettkampf 🏁</span>
	<span>🏊 Swim <span class="legend" style="background:#0284c7"></span></span>
	<span>🚴 Bike <span class="legend" style="background:#d97706"></span></span>
	<span>🏃 Run <span class="legend" style="background:#16a34a"></span></span>
</div>

<style>
	.month-calendar {
		border: 1px solid #e2e8f0;
		border-radius: 0.75rem;
		overflow: hidden;
		background: #fff;
	}
	.month-row {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
	}
	.month-headcell {
		background: #f1f5f9;
		text-align: center;
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.4rem 0;
		text-transform: uppercase;
	}
	.month-cell {
		min-height: 6.5rem;
		padding: 0.25rem;
		border-top: 1px solid #e2e8f0;
		border-left: 1px solid #e2e8f0;
		min-width: 0;
	}
	.month-row .month-cell:first-child {
		border-left: 0;
	}
	.month-cell.outside {
		background: #f8fafc;
		opacity: 0.65;
	}
	.month-cell.today {
		background: #eff6ff;
		box-shadow: inset 0 0 0 2px #0284c7;
	}
	.month-cell.race-day {
		background: #fffbeb;
	}
	.day-number {
		font-size: 0.75rem;
		font-weight: 600;
		color: #475569;
		margin-bottom: 0.15rem;
	}
	.entries {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
	}
	.chip {
		display: flex;
		align-items: center;
		gap: 0.2rem;
		width: 100%;
		min-width: 0;
		font-size: 0.7rem;
		line-height: 1.2;
		padding: 0.15rem 0.3rem;
		border-radius: 0.35rem;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
		border: 0;
		color: #0f172a;
	}
	.chip-text {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		min-width: 0;
	}
	.chip-planned {
		background: #fff;
		border: 1px dashed var(--sport);
		border-left: 4px solid var(--sport);
	}
	.chip-completed {
		background: var(--sport-soft);
		border: 1px solid var(--sport);
		border-left: 4px solid var(--sport);
		font-weight: 600;
	}
	.chip-race {
		background: #fef3c7;
		border: 1px solid #f59e0b;
		font-weight: 600;
	}
	.chip:hover,
	.chip:focus-visible {
		outline: 2px solid #0284c7;
		outline-offset: 1px;
	}
	.legend {
		display: inline-block;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 0.2rem;
		vertical-align: middle;
	}
	.legend-planned {
		border: 1px dashed #64748b;
		background: #fff;
	}
	.legend-completed {
		background: #dcfce7;
		border: 1px solid #16a34a;
	}
	.legend-race {
		background: #fef3c7;
		border: 1px solid #f59e0b;
	}

	@media (max-width: 575.98px) {
		.month-cell {
			min-height: 3.6rem;
			padding: 0.15rem;
		}
		.entries {
			flex-direction: row;
			flex-wrap: wrap;
		}
		.chip {
			width: auto;
			padding: 0.1rem 0.25rem;
		}
		.chip-text {
			display: none;
		}
	}
</style>
