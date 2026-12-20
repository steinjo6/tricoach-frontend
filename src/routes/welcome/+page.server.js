import { redirect } from '@sveltejs/kit';

/** Die getrennte Willkommen-Seite wird nicht mehr verwendet. */
export function load() {
	throw redirect(303, '/dashboard');
}
