<script>
	import { getInitials } from '#lib/user.js';

	let { user = {}, emoji = '', image = '', size = 36 } = $props();
	let initials = $derived(getInitials(user));
	let failedImage = $state('');
	let showImage = $derived(Boolean(image) && failedImage !== image);
</script>

<span
	class="avatar d-inline-flex align-items-center justify-content-center rounded-circle overflow-hidden flex-shrink-0"
	style="width: {size}px; height: {size}px; font-size: {Math.round(size * 0.5)}px;"
	aria-hidden="true"
>
	{#if showImage}
		<img src={image} alt="" width={size} height={size} onerror={() => (failedImage = image)} />
	{:else if emoji}
		<span class="avatar-emoji">{emoji}</span>
	{:else}
		<span class="avatar-initials" style="font-size: {Math.round(size * 0.4)}px;">{initials}</span>
	{/if}
</span>

<style>
	.avatar {
		background: linear-gradient(135deg, #e0f2fe, #dcfce7);
		border: 1px solid #cbd5e1;
		line-height: 1;
	}
	.avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.avatar-initials {
		font-weight: 700;
		color: #0f4c75;
	}
</style>
