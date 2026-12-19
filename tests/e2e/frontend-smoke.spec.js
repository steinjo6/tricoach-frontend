import { test, expect, mockApiUrl } from './fixtures.js';

async function resetMockApi() {
	const response = await fetch(`${mockApiUrl}/__reset`, { method: 'POST' });
	if (!response.ok) throw new Error(`Mock API reset failed with status ${response.status}`);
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

test('signup shows Coach and Athlete pricing without payment or admin options', async ({ page }) => {
	await page.goto('/signup');

	await expect(page.getByRole('heading', { name: 'TriCoach-Konto erstellen' })).toBeVisible();
	await expect(page.getByText('CHF 7.99 / Monat')).toBeVisible();
	await expect(page.getByText('CHF 76 / Jahr')).toBeVisible();
	await expect(page.getByText('CHF 18.99 / Monat')).toBeVisible();
	await expect(page.getByText('CHF 182 / Jahr')).toBeVisible();
	await expect(page.getByText(/keine Zahlung, kein Checkout und keine Abrechnung/i)).toBeVisible();
	await expect(page.locator('input[name="role"][value="ADMIN"]')).toHaveCount(0);
	await expect(page.locator('input[name*="card" i], form[action*="checkout" i], a[href*="payment" i]')).toHaveCount(0);

	await page.locator('input[name="role"][value="COACH"]').check();
	await expect(page).toHaveURL(/\/signup$/);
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

test('athlete can send a coaching request', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/coaching');

	await page.getByLabel('Coach-ID').fill('coach-1');
	await page.getByRole('button', { name: 'Anfrage senden' }).click();
	await expect(page.getByRole('alert')).toContainText('Verbindungsanfrage wurde gesendet.');
});

test('coach can accept a pending athlete request', async ({ page }) => {
	await signInAs(page, 'COACH');
	await page.goto('/coaching');

	await expect(page.getByText('Jamie Athlete')).toBeVisible();
	await page.getByRole('button', { name: 'Annehmen' }).click();
	await expect(page.getByRole('alert')).toContainText('Anfrage angenommen.');
});

test('GPX upload updates status and renders plan-versus-actual metrics', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/workouts?scope=OWN');
	await page.waitForLoadState('networkidle');

	await expect(page.getByText(/GPX_REQUIRED.*GPX ausstehend/)).toBeVisible();
	await page.getByRole('button', { name: 'GPX hochladen' }).click();
	await expect(page.getByRole('heading', { name: /GPX hochladen/ })).toBeVisible();
	await page.locator('input[type="file"][name="file"]').setInputFiles({
		name: 'smoke-track.gpx',
		mimeType: 'application/gpx+xml',
		buffer: Buffer.from('<gpx version="1.1"></gpx>')
	});
	await page.getByRole('button', { name: /GPX analysieren/ }).click();

	await expect(page.getByText('GPX-Datei analysiert und Einheit gespeichert.')).toBeVisible();
	await expect(page.getByText(/COMPLETED_WITH_GPX.*Mit GPX abgeschlossen/)).toBeVisible();
	await expect(page.getByText('Soll-Ist-Vergleich', { exact: true })).toBeVisible();
	await expect(page.getByText(/Ist 10\.4 km/)).toBeVisible();
	await expect(page.getByText(/Δ \+0\.4 km/)).toBeVisible();
});

test('chat displays a backend balance error and retries successfully', async ({ page }) => {
	await signInAs(page, 'ATHLETE');
	await page.goto('/chat');

	await page.locator('textarea').fill('Wie war mein Training?');
	await page.getByRole('button', { name: /Senden/ }).click();
	await expect(page.getByRole('alert')).toContainText('Chat-Balance momentan nicht verfügbar.');
	await page.getByRole('button', { name: 'Erneut versuchen' }).click();
	await expect(page.getByText('Der erneute Versuch war erfolgreich.')).toBeVisible();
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
