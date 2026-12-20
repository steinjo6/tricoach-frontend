import { redirect } from '@sveltejs/kit';

/** Wettkämpfe werden im Dashboard-Modal verwaltet; alte Links (`/races`) führen dorthin. */
export function GET() {
	throw redirect(308, '/dashboard');
}
