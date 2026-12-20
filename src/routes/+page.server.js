import { redirect } from '@sveltejs/kit';

/** Angemeldete Nutzer landen direkt im Dashboard; es gibt keine separate Willkommen-Seite. */
export function load({ locals }) {
	if (locals.isAuthenticated) throw redirect(303, '/dashboard');
	return {};
}
