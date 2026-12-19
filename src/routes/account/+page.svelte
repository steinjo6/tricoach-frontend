<script>
    import { getAllowedRoles } from '#lib/roles.js';

    let { data } = $props();
    let user = $derived(data.user);
    let isAuthenticated = $derived(data.isAuthenticated);
    let displayName = $derived(
        user?.name ||
            [user?.given_name, user?.family_name].filter(Boolean).join(' ') ||
            user?.nickname ||
            user?.email ||
            'Name nicht angegeben'
    );
    let roles = $derived(getAllowedRoles(user));
</script>

<div class="container py-4">
    <div class="row justify-content-center">
        <div class="col-lg-8">
            <div class="card shadow-sm">
                <div class="card-body p-4">
                    <h1 class="h2 mb-4">Mein Konto</h1>

                    {#if isAuthenticated}
                        {#if user.picture}
                            <p><img src={user.picture} alt="Profilbild" class="rounded-circle mb-3" width="80" height="80" /></p>
                        {/if}
                        <dl class="row mb-0">
                            <dt class="col-sm-4">Name</dt>
                            <dd class="col-sm-8">{displayName}</dd>
                            <dt class="col-sm-4">Vorname</dt>
                            <dd class="col-sm-8">{user.given_name || 'Nicht angegeben'}</dd>
                            <dt class="col-sm-4">Nachname</dt>
                            <dd class="col-sm-8">{user.family_name || 'Nicht angegeben'}</dd>
                            <dt class="col-sm-4">E-Mail</dt>
                            <dd class="col-sm-8">{user.email || 'Nicht angegeben'}</dd>
                            <dt class="col-sm-4">Rolle</dt>
                            <dd class="col-sm-8">
                                {#if roles.length > 0}
                                    {roles.map((role) => role === 'COACH' ? 'Coach' : 'Athlete').join(', ')}
                                {:else}
                                    Noch keine Rolle verfügbar
                                {/if}
                            </dd>
                        </dl>
                    {:else}
                        <p class="mb-0">Du bist nicht angemeldet.</p>
                    {/if}
                </div>
            </div>
        </div>
    </div>
</div>