<script>
    import { enhance } from '$app/forms';
    import { page } from '$app/state';
    import { actionUrl } from '#lib/form-action.js';
    import { onMount } from 'svelte';
    import Avatar from '#lib/components/Avatar.svelte';
    import { AVATAR_EMOJIS, validateAvatarFile } from '#lib/avatar.js';
    import { avatarState, clearAvatarImage, loadAvatarImage, saveAvatarImage } from '#lib/avatar-state.svelte.js';
    import { guardedEnhance } from '#lib/form-submit.js';
    import { LANGUAGES } from '#lib/preferences.js';
    import { getRoleLabels, resolveNameParts } from '#lib/user.js';

    let { data, form } = $props();
    let user = $derived(data.user);
    let isAuthenticated = $derived(data.isAuthenticated);
    let avatarEmoji = $derived(data.avatarEmoji);
    let name = $derived(resolveNameParts(user));
    let roleLabels = $derived(getRoleLabels(user));
    let preferences = $derived(data.preferences);
    let preferencesAvailable = $derived(data.preferencesAvailable);
    let displayNameValue = $derived(preferences?.displayName ?? '');

    let timeZone = $state('');
    let imageMessage = $state('');
    let imageError = $state('');
    let processingImage = $state(false);
    let selectedEmoji = $state('');

    onMount(() => {
        timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        loadAvatarImage(user?.email);
    });

    $effect(() => {
        selectedEmoji = avatarEmoji;
    });

    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const image = new Image();
            image.onload = () => {
                URL.revokeObjectURL(url);
                resolve(image);
            };
            image.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Das Bild konnte nicht gelesen werden.'));
            };
            image.src = url;
        });
    }

    async function handleImageChange(event) {
        const input = event.currentTarget;
        const file = input.files?.[0];
        imageError = '';
        imageMessage = '';
        if (!file) return;

        const problem = validateAvatarFile(file);
        if (problem) {
            imageError = problem;
            input.value = '';
            return;
        }

        processingImage = true;
        try {
            const image = await loadImage(file);
            const side = Math.min(image.naturalWidth, image.naturalHeight);
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            const context = canvas.getContext('2d');
            context.drawImage(
                image,
                (image.naturalWidth - side) / 2,
                (image.naturalHeight - side) / 2,
                side,
                side,
                0,
                0,
                256,
                256
            );
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            if (saveAvatarImage(user?.email, dataUrl)) {
                imageMessage = 'Profilbild gespeichert (nur in diesem Browser).';
            } else {
                imageError = 'Das Profilbild konnte im Browser nicht gespeichert werden. Wähle stattdessen ein Emoji.';
            }
        } catch (error) {
            imageError = error?.message || 'Das Bild konnte nicht verarbeitet werden.';
        } finally {
            processingImage = false;
            input.value = '';
        }
    }

    function removeImage() {
        clearAvatarImage(user?.email);
        imageMessage = 'Profilbild entfernt.';
        imageError = '';
    }
</script>

<svelte:head>
    <title>Konto | TriCoach</title>
</svelte:head>

<div class="row justify-content-center py-3">
    <div class="col-lg-8">
        <h1 class="h2 mb-3">Mein Konto</h1>

        {#if !isAuthenticated}
            <div class="alert alert-warning" role="alert">Du bist nicht angemeldet. <a href="/login">Zur Anmeldung</a></div>
        {:else}
            <div class="card shadow-sm mb-3">
                <div class="card-body p-4">
                    <div class="d-flex align-items-center gap-3 mb-4">
                        <Avatar {user} emoji={avatarEmoji} image={avatarState.image} size={72} />
                        <div class="min-w-0">
                            <div class="h5 mb-0 text-truncate">{[name.firstName, name.lastName].filter(Boolean).join(' ') || 'Name nicht angegeben'}</div>
                            <div class="text-muted small text-truncate">{user.email || 'Nicht angegeben'}</div>
                        </div>
                    </div>
                    <dl class="row mb-0" aria-label="Kontodaten">
                        <dt class="col-sm-4">Vorname</dt>
                        <dd class="col-sm-8">{name.firstName || 'Nicht angegeben'}</dd>
                        <dt class="col-sm-4">Nachname</dt>
                        <dd class="col-sm-8">{name.lastName || 'Nicht angegeben'}</dd>
                        <dt class="col-sm-4">E-Mail</dt>
                        <dd class="col-sm-8 text-break">{user.email || 'Nicht angegeben'}</dd>
                        <dt class="col-sm-4">Rolle</dt>
                        <dd class="col-sm-8 mb-0">{roleLabels.length > 0 ? roleLabels.join(', ') : 'Noch keine Rolle verfügbar'}</dd>
                    </dl>
                </div>
            </div>

            <div class="card shadow-sm mb-3" id="profil">
                <div class="card-body p-4">
                    <h2 class="h5">Profil &amp; Einstellungen</h2>
                    {#if form?.message && form.action === 'savePreferences'}
                        <div class="alert {form.success ? 'alert-success' : 'alert-danger'} py-2" role="alert">{form.message}</div>
                    {/if}
                    {#if !preferencesAvailable}
                        <div class="alert alert-warning py-2 small" role="status" data-testid="preferences-unavailable">
                            Die gespeicherten Einstellungen sind momentan nicht erreichbar. Du kannst sie später erneut öffnen.
                        </div>
                    {/if}
                    <form method="POST" action={actionUrl('savePreferences', page.url.searchParams)} use:enhance={guardedEnhance(async ({ update }) => update({ reset: false }))}>
                        <div class="row g-3">
                            <div class="col-md-7">
                                <label for="displayName" class="form-label">Anzeigename</label>
                                <input id="displayName" name="displayName" class="form-control" maxlength="60" value={displayNameValue} placeholder="Wie sollen dich andere sehen?" disabled={!preferencesAvailable} />
                                <div class="form-text">Wird oben rechts angezeigt. Leer = Name aus dem Konto.</div>
                            </div>
                            <div class="col-md-5">
                                <label for="language" class="form-label">Sprache</label>
                                <select id="language" name="language" class="form-select" disabled={!preferencesAvailable}>
                                    {#each LANGUAGES as option}
                                        <option value={option.value} selected={option.value === (preferences?.language ?? '')}>{option.label}</option>
                                    {/each}
                                </select>
                            </div>
                        </div>
                        <p class="text-muted small mt-2 mb-0">Avatar bzw. Emoji wählst du im Abschnitt «Avatar» weiter unten.</p>
                        <button type="submit" class="btn btn-primary btn-sm mt-3" disabled={!preferencesAvailable} data-loading-text="Wird gespeichert...">Profil speichern</button>
                    </form>
                </div>
            </div>

            <div class="card shadow-sm mb-3">
                <div class="card-body p-4">
                    <h2 class="h5">Avatar</h2>                    <p class="text-muted small">
                        Wähle ein Emoji oder lade ein Profilbild hoch. Das Emoji wird in deinen Einstellungen gespeichert,
                        das Profilbild nur lokal in diesem Browser.
                    </p>

                    {#if form?.message && form.action !== 'savePreferences'}
                        <div class="alert {form.success ? 'alert-success' : 'alert-danger'} py-2" role="alert">{form.message}</div>
                    {/if}

                    <form method="POST" action={actionUrl('setEmoji', page.url.searchParams)} use:enhance={guardedEnhance(async ({ update }) => update({ reset: false }))}>
                        <fieldset>
                            <legend class="form-label fs-6">Emoji</legend>
                            <div class="d-flex flex-wrap gap-2 mb-3">
                                {#each AVATAR_EMOJIS as emoji}
                                    <label class="emoji-option" class:selected={selectedEmoji === emoji}>
                                        <input type="radio" name="emoji" value={emoji} bind:group={selectedEmoji} class="visually-hidden" />
                                        <span aria-hidden="true">{emoji}</span>
                                        <span class="visually-hidden">Emoji {emoji}</span>
                                    </label>
                                {/each}
                            </div>
                        </fieldset>
                        <button type="submit" class="btn btn-primary btn-sm" disabled={!selectedEmoji} data-loading-text="Wird gespeichert...">Emoji übernehmen</button>
                    </form>

                    <hr />

                    <label for="avatarImage" class="form-label">Profilbild (PNG, JPEG oder WebP, max. 2 MB)</label>
                    <input
                        id="avatarImage"
                        type="file"
                        class="form-control"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={processingImage}
                        onchange={handleImageChange}
                    />
                    {#if imageError}<div class="alert alert-danger py-2 mt-2 mb-0" role="alert">{imageError}</div>{/if}
                    {#if imageMessage}<div class="alert alert-success py-2 mt-2 mb-0" role="status">{imageMessage}</div>{/if}

                    <div class="d-flex flex-wrap gap-2 mt-3">
                        {#if avatarState.image}
                            <button type="button" class="btn btn-outline-secondary btn-sm" onclick={removeImage}>Profilbild entfernen</button>
                        {/if}
                        {#if avatarEmoji}
                            <form method="POST" action={actionUrl('clearAvatar', page.url.searchParams)} use:enhance={guardedEnhance(async ({ update }) => update())}>
                                <button type="submit" class="btn btn-outline-secondary btn-sm" data-loading-text="Wird zurückgesetzt...">Emoji zurücksetzen</button>
                            </form>
                        {/if}
                    </div>
                </div>
            </div>

            <div class="card shadow-sm">
                <div class="card-body p-4">
                    <h2 class="h5">Einstellungen</h2>
                    <dl class="row mb-3">
                        <dt class="col-sm-4">Anmeldung</dt>
                        <dd class="col-sm-8"><span class="badge text-bg-success">Über Auth0 angemeldet</span></dd>
                        <dt class="col-sm-4">Einheiten</dt>
                        <dd class="col-sm-8">Kilometer, Minuten, Pace in min/km</dd>
                        <dt class="col-sm-4">Zeitzone</dt>
                        <dd class="col-sm-8 mb-0">{timeZone || 'Wird ermittelt…'}</dd>
                    </dl>
                    <form method="POST" action="/logout">
                        <button type="submit" class="btn btn-outline-primary">Abmelden</button>
                    </form>
                </div>
            </div>
        {/if}
    </div>
</div>

<style>
    .emoji-option {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.6rem;
        height: 2.6rem;
        font-size: 1.4rem;
        border: 2px solid #e2e8f0;
        border-radius: 0.75rem;
        cursor: pointer;
        background: #fff;
    }
    .emoji-option.selected {
        border-color: #0284c7;
        background: #f0f9ff;
    }
    .emoji-option:focus-within {
        outline: 2px solid #0284c7;
        outline-offset: 2px;
    }
</style>
