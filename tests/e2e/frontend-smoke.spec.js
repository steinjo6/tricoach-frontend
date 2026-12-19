import { test, expect, mockApiUrl } from './fixtures.js';

async function resetMockApi() {
	const response = await fetch(`${mockApiUrl}/__reset`, { method: 'POST' });
	if (!response.ok) throw new Error(`Mock API reset failed with status ${response.status}`);
}

async function uploadGpxToMock() {
	const response = await fetch(`${mockApiUrl}/api/workout/own-workout/gpx`, { method: 'POST' });
	if (!response.ok) throw new Error(`Mock GPX upload failed with status ${response.status}`);
}

async function signInAs(page, role, claims = {}) {
	const user = {
		name: `${role} Test`,
		email: `${role.toLowerCase()}@example.test`,
		user_roles: [role],
		...claims
	};
	await page.context().addCookies([
		{ name: 'jwt_token', value: `mock-${role.toLowerCase()}-token`, url: 'http://127.0.0.1:4173' },
		{ name: 'user_info', value: encodeURIComponent(JSON.stringify(user)), url: 'http://127.0.0.1:4173' }
	]);
}

test.beforeEach(resetMockApi);

test('login shows the brand card with clear German actions', async ({ page }) => {
	await page.goto('/login');

	await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
	await expect(page.getByLabel('TriCoach').first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Anmelden' })).toBeVisible();
	await expect(page.getByRole('link', { name: /Registrieren/ }).first()).toBeVisible();
	await expect(page.getByText(/Please|Login failed/)).toHaveCount(0);
});

test('signup shows Coach and Athlete pricing and requires first and last name', async ({ page }) => {
	await page.goto('/signup');

	await expect(page.getByRole('heading', { name: 'TriCoach-Konto erstellen' })).toBeVisible();
	await expect(page.getByText('CHF 7.99 / Monat')).toBeVisible();
	await expect(page.getByText('CHF 76 / Jahr')).toBeVisible();
	await expect(page.getByText('CHF 18.99 / Monat')).toBeVisible();
	await expect(page.getByText('CHF 182 / Jahr')).toBeVisible();
	await expect(page.getByText(/keine Zahlung, kein Checkout und keine Abrechnung/i)).toBeVisible();
	await expect(page.locator('input[name="role"][value="ADMIN"]')).toHaveCount(0);
	await expect(page.locator('input[name*="card" i], form[action*="checkout" i], a[href*="payment" i]')).toHaveCount(0);

	await expect(page.locator('#firstName')).toHaveAttribute('required', '');
	await expect(page.locator('#lastName')).toHaveAttribute('required', '');
	await expect(page.getByText('(optional)')).toHaveCount(0);

	await page.locator('input[name="role"][value="COACH"]').check();
	await expect(page).toHaveURL(/\/signup$/);
});

test('signup server validation names the missing first and last name fields', async ({ page }) => {
	await page.goto('/signup');
	await page.waitForLoadState('networkidle');

	await page.locator('input[name="role"][value="ATHLETE"]').check();
	await page.locator('#email').fill('new@example.test');
	await page.locator('#password').fill('Secret123!');
	// Browser-Validierung umgehen, um die serverseitige Prüfung zu testen
	await page.locator('form').evaluate((form) => form.setAttribute('novalidate', ''));
	await page.getByRole('button', { name: 'Konto erstellen' }).click();

	await expect(page.getByRole('alert').first()).toContainText('Vorname, Nachname');
	await expect(page.getByText('Bitte Vorname angeben.')).toBeVisible();
	await expect(page.getByText('Bitte Nachname angeben.')).toBeVisible();
	await expect(page.locator('#email')).toHaveValue('new@example.test');
});

test('coach dashboard pages through weeks and identifies the athlete on scheduled workouts', async ({ page }) => {
	await signInAs(page, 'COACH');
	await page.goto('/dashboard');

	await expect(page.getByRole('heading', { name: 'Trainings-Dashboard' })).toBeVisible();
	await expect(page.getByText('Athlet: Jamie Athlete')).toBeVisible();
	await page.getByRole('link', { name: 'Vorherige Woche' }).click();
	await expect(page).toHaveURL(/weekOffset=-1/);
	await expect(page.getByText(/20\d{2}-\d{2}-\d{2} bis 20\d{2}-\d{2}-\d{2}/)).toBeVisible();
	await expect(page.getByText(/scheduledDate|Mockup 03/i)).toHaveCount(0);
});

test('demo accounts see a non-blocking exam banner without payment wording', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/dashboard');
	await page.waitForLoadState('networkidle');

	const banner = page.getByTestId('demo-banner');
	await expect(banner).toBeVisible();
	await expect(banner).toContainText('keine Zahlung und keine Abrechnung');
	await page.getByRole('button', { name: 'Hinweis ausblenden' }).click();
	await expect(banner).toHaveCount(0);
});

test('month calendar opens a planned workout in the modal and rejects broken or wrong GPX files', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/dashboard?view=month');
	await page.waitForLoadState('networkidle');

	await expect(page.getByRole('grid', { name: /Monatskalender/ })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Heute', exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Diese Woche' })).toBeVisible();

	await page.getByRole('button', { name: /Laufen: Geplanter Dauerlauf \(geplant\)/ }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('Geplanter Dauerlauf');
	await expect(dialog).toContainText('GPX ausstehend');

	await page.locator('#gpxFile').setInputFiles({ name: 'broken.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from('<gpx><trk></gpx>') });
	await expect(dialog.getByRole('alert')).toContainText('fehlerhaftes XML');
	await expect(page.getByRole('button', { name: /GPX analysieren/ })).toBeDisabled();

	await page.locator('#gpxFile').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('png') });
	await expect(dialog.getByRole('alert')).toContainText('Falsche Datei');

	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('completed workout can be removed from the calendar modal after confirmation', async ({ page }) => {
	await uploadGpxToMock();
	await signInAs(page, 'ATHLETE');
	await page.goto('/dashboard?view=month');
	await page.waitForLoadState('networkidle');

	await page.getByRole('button', { name: /Laufen: Geplanter Dauerlauf \(abgeschlossen\)/ }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('Mit GPX abgeschlossen');
	await expect(dialog).toContainText('10.4 km');

	await dialog.getByRole('button', { name: 'Ist löschen' }).click();
	await expect(dialog).toContainText('wirklich gelöscht werden');
	await dialog.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(dialog).not.toContainText('wirklich gelöscht werden');

	await dialog.getByRole('button', { name: 'Ist löschen' }).click();
	await dialog.getByRole('button', { name: 'Ist löschen' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Durchgeführte Einheit gelöscht' })).toBeVisible();
	await expect(page.getByRole('button', { name: /Geplanter Dauerlauf \(geplant\)/ })).toBeVisible();
});

test('athlete can send a coaching request to a coach and sees permission details', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/coaching');
	await page.waitForLoadState('networkidle');

	await page.getByLabel('E-Mail deines Coaches').fill('coach@example.test');
	await page.getByRole('button', { name: 'Anfrage senden' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Verbindungsanfrage wurde gesendet.');

	await page.getByLabel('E-Mail deines Coaches').fill('forbidden@example.test');
	await page.getByRole('button', { name: 'Anfrage senden' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Nur Coaches dürfen Coaching-Anfragen senden.');
	await expect(page.getByRole('alert').first()).toContainText('Keine Berechtigung');
});

test('coach sees duplicate and unknown targets clearly and can copy the invite link', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await signInAs(page, 'COACH');
	await page.goto('/coaching');
	await page.waitForLoadState('networkidle');

	await page.getByLabel('Athleten-E-Mail oder -ID').fill('taken@example.test');
	await page.getByRole('button', { name: 'Anfrage senden' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Der Athlet wird bereits von dir betreut.');
	await expect(page.getByRole('alert').first()).toContainText('bereits verknüpft');

	await page.getByLabel('Athleten-E-Mail oder -ID').fill('unknown@example.test');
	await page.getByRole('button', { name: 'Anfrage senden' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Athlet nicht gefunden.');

	await page.getByRole('button', { name: 'Link kopieren' }).click();
	await expect(page.getByText('Einladungslink kopiert.')).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/coaching?invite=coach%40example.test');
});

test('athlete can accept a pending coach request and then writes in the messenger', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/coaching');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('Casey Coach').first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Zurückziehen' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Annehmen' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Anfrage angenommen.');

	await expect(page.getByRole('heading', { name: 'Messenger' })).toBeVisible();
	await expect(page.getByText('Lokaler Fallback')).toBeVisible();
	await page.locator('#messageText').fill('Danke für die Betreuung!');
	await page.getByRole('button', { name: 'Senden', exact: true }).click();
	await expect(page.getByText('Danke für die Betreuung!')).toBeVisible();

	await page.getByRole('button', { name: /Einheit senden \/ als Entwurf vorschlagen/ }).click();
	await page.locator('#propTitle').fill('Lockerer Lauf');
	await page.locator('#propDate').fill('2030-01-15');
	await page.getByRole('button', { name: 'Entwurf senden' }).click();
	await expect(page.getByRole('link', { name: 'Als Entwurf in Einheiten öffnen' })).toHaveAttribute('href', /draftTitle=Lockerer\+Lauf/);

	await page.reload();
	await expect(page.getByText('Danke für die Betreuung!')).toBeVisible();
});

test('coach sees the sent request and can withdraw it', async ({ page }) => {
	await signInAs(page, 'COACH');
	await page.goto('/coaching');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('Jamie Athlete').first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'Annehmen' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Zurückziehen' }).click();
	await expect(page.getByRole('alert').first()).toContainText('Anfrage zurückgezogen');
});

test('GPX upload updates status and renders plan-versus-actual metrics', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/workouts?scope=OWN');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText('GPX ausstehend').first()).toBeVisible();
	await expect(page.getByText(/GPX_REQUIRED|COMPLETED_WITH_GPX|athlete@example\.test|own-workout/)).toHaveCount(0);
	await page.getByRole('button', { name: 'GPX hochladen' }).click();
	await expect(page.getByRole('heading', { name: 'GPX hochladen' })).toBeVisible();
	await page.locator('input[type="file"][name="file"]').setInputFiles({
		name: 'smoke-track.gpx',
		mimeType: 'application/gpx+xml',
		buffer: Buffer.from('<gpx version="1.1"></gpx>')
	});
	await page.getByRole('button', { name: /GPX analysieren/ }).click();

	await expect(page.getByText('GPX-Datei analysiert und Einheit gespeichert.')).toBeVisible();
	await expect(page.getByText('Mit GPX abgeschlossen').first()).toBeVisible();
	await page.getByRole('button', { name: /Details/ }).click();
	await expect(page.getByText('Soll-Ist-Vergleich', { exact: true })).toBeVisible();
	await expect(page.getByText(/Ist 10\.4 km/).first()).toBeVisible();
	await expect(page.getByText(/Δ \+0\.4 km/)).toBeVisible();
});

test('performance board explains the RPE fallback when GPX has no heart rate', async ({ page }) => {
	await uploadGpxToMock();
	await signInAs(page, 'ATHLETE');
	await page.goto('/workouts?scope=OWN');

	await expect(page.getByRole('heading', { name: 'Performance Board' })).toBeVisible();
	await expect(page.getByText('CTL (Fitness)')).toBeVisible();
	await expect(page.getByText('TSB (Form)', { exact: true })).toBeVisible();
	await expect(page.getByText(/kein Puls erkannt/)).toBeVisible();
});

test('chat displays a backend balance error with technical details and retries successfully', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/chat');
	await page.waitForLoadState('networkidle');

	await page.locator('textarea').fill('Wie war mein Training?');
	await page.getByRole('button', { name: /Senden/ }).click();
	await expect(page.getByRole('alert')).toContainText('Chat-Balance momentan nicht verfügbar.');

	await page.getByText('Technische Details').click();
	await expect(page.getByText('Statuscode')).toBeVisible();
	await expect(page.getByRole('alert')).toContainText('503');
	await expect(page.getByRole('alert')).toContainText('Zeitstempel');

	await page.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(page.getByText('Der erneute Versuch war erfolgreich.')).toBeVisible();
});

test('account shows name, e-mail and role, offers an emoji avatar and rejects wrong image types', async ({ page }) => {
	await signInAs(page, 'ATHLETE', { name: 'Alex Athlete', given_name: 'Alex', family_name: 'Athlete' });
	await page.goto('/account');
	await page.waitForLoadState('networkidle');

	const core = page.locator('dl[aria-label="Kontodaten"]');
	await expect(core.getByText('Vorname')).toBeVisible();
	await expect(core.getByText('Nachname')).toBeVisible();
	await expect(core.getByText('E-Mail')).toBeVisible();
	await expect(core.getByText('Rolle')).toBeVisible();
	await expect(core.getByText('athlete@example.test')).toHaveCount(1);

	await page.getByLabel('Emoji 🏆').check({ force: true });
	await page.getByRole('button', { name: 'Emoji übernehmen' }).click();
	await expect(page.getByRole('alert').filter({ hasText: 'Avatar gespeichert.' })).toBeVisible();

	await page.locator('#avatarImage').setInputFiles({ name: 'avatar.txt', mimeType: 'text/plain', buffer: Buffer.from('nope') });
	await expect(page.getByRole('alert').filter({ hasText: 'Nur PNG-, JPEG- oder WebP-Bilder sind erlaubt.' })).toBeVisible();
});

test('account uses safe name fallbacks when name claims are empty', async ({ page }) => {
	await signInAs(page, 'ATHLETE', {
		name: '',
		given_name: '',
		family_name: '',
		nickname: ''
	});
	await page.goto('/account');

	await expect(page.getByRole('heading', { name: 'Mein Konto' })).toBeVisible();
	await expect(page.getByText('athlete@example.test').first()).toBeVisible();
	await expect(page.getByText('Nicht angegeben').first()).toBeVisible();
	await expect(page.getByText('undefined')).toHaveCount(0);
});

test('pages do not scroll horizontally on a phone viewport', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 740 });
	await signInAs(page, 'ATHLETE');

	for (const path of ['/dashboard?view=month', '/workouts', '/coaching', '/account']) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
	}
});
