import { env } from '$env/dynamic/public';
import { fail } from '@sveltejs/kit';

const DEFAULT_API_BASE_URL =
	'https://tricoach-backend-steinjo6-e4gad5b5b9e4cfdd.belgiumcentral-01.azurewebsites.net';

export async function load({ url, fetch, cookies }) {
	const token = cookies.get('jwt_token');
	const currentPage = parseInt(url.searchParams.get('pageNumber') || '1');
	const pageSize = parseInt(url.searchParams.get('pageSize') || '4');

	const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;
	const targetUrl = `${baseUrl}/api/athlete?pageSize=${pageSize}&pageNumber=${currentPage}`;

	try {
		const response = await fetch(targetUrl, {
			headers: {
				Authorization: `Bearer ${token}`
			}
		});

		if (response.ok) {
			const data = await response.json();
			return {
				athletes: data.content || [],
				nrOfPages: data.totalPages || 0,
				currentPage: currentPage
			};
		}
	} catch (error) {
		console.error('[DEBUG] Fetch-Fehler Athletes:', error);
	}

	return {
		athletes: [],
		nrOfPages: 0,
		currentPage: 1
	};
}

export const actions = {
	default: async ({ request, fetch, cookies, locals }) => {
		if (!locals.isAuthenticated) {
			return fail(401, { success: false, message: 'Nicht eingeloggt.' });
		}

		if (!locals.isCoach) {
			return fail(403, {
				success: false,
				message: 'Nur Coaches oder Admins dürfen Athletes anlegen.'
			});
		}

		const token = cookies.get('jwt_token');
		const formData = await request.formData();

		const name = formData.get('name')?.toString().trim();
		const email = formData.get('email')?.toString().trim();

		if (!name || !email) {
			return fail(400, {
				success: false,
				message: 'Bitte Name und E-Mail angeben.'
			});
		}

		const athletePayload = { name, email };
		const baseUrl = env.PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL;

		try {
			const response = await fetch(`${baseUrl}/api/athlete`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify(athletePayload)
			});

			if (response.ok) {
				return { success: true };
			}
			return fail(response.status, {
				success: false,
				message: `Fehler beim Erstellen (${response.status})`
			});
		} catch (error) {
			return fail(500, { success: false, message: 'Backend nicht erreichbar.' });
		}
	}
};