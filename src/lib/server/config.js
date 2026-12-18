import { env as publicEnv } from '$env/dynamic/public';
import { env as privateEnv } from '$env/dynamic/private';

/**
 * Standard-Backend-URL für die TriCoach-Plattform (Azure App Service).
 */
export const DEFAULT_BACKEND_URL =
	'https://tricoach-backend-steinjo6-e4gad5b5b9e4cfdd.belgiumcentral-01.azurewebsites.net';

/**
 * Ermittelt die konfigurierte Backend-Basis-URL.
 * Berücksichtigt Umgebungsvariablen (private API_BASE_URL, public PUBLIC_API_BASE_URL)
 * oder fällt auf DEFAULT_BACKEND_URL zurück.
 *
 * @param {object} [customEnv] - Optionales Environment-Objekt für deterministische Tests.
 * @returns {string} Die ermittelte Backend-Basis-URL ohne nachgestellten Slash.
 */
export function getBackendUrl(customEnv) {
	const candidate =
		customEnv?.API_BASE_URL ||
		customEnv?.PUBLIC_API_BASE_URL ||
		privateEnv?.API_BASE_URL ||
		publicEnv?.PUBLIC_API_BASE_URL ||
		DEFAULT_BACKEND_URL;

	return String(candidate).replace(/\/+$/, '');
}
