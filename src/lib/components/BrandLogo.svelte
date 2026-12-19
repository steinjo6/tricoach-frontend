<script>
	let { size = 36, showWordmark = true, href = null, class: className = '' } = $props();
	const uid = $props.id();
</script>

<svelte:element
	this={href ? 'a' : 'span'}
	{href}
	class="brand-logo d-inline-flex align-items-center gap-2 text-decoration-none {className}"
	aria-label="TriCoach"
>
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width={size}
		height={size}
		viewBox="0 0 48 48"
		class="flex-shrink-0"
		role="img"
		aria-hidden="true"
		focusable="false"
	>
		<defs>
			<linearGradient id="{uid}-g" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stop-color="#0284c7" />
				<stop offset="1" stop-color="#16a34a" />
			</linearGradient>
		</defs>
		<rect width="48" height="48" rx="12" fill="url(#{uid}-g)" />
		<path d="M9 16c3-3.5 6-3.5 9 0s6 3.5 9 0 6-3.5 9 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
		<circle cx="15" cy="32" r="5.5" fill="none" stroke="#fff" stroke-width="3" />
		<circle cx="33" cy="32" r="5.5" fill="none" stroke="#fff" stroke-width="3" />
		<path d="M15 32l7-9h8l3 9M22 23l4 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
	</svg>
	{#if showWordmark}
		<span class="brand-wordmark fw-bold" style="font-size: {Math.round(size * 0.56)}px;">
			<span class="text-dark">Tri</span><span class="brand-accent">Coach</span>
		</span>
	{/if}
</svelte:element>
