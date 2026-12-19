const ALLOWED_ROLES = new Set(['COACH', 'ATHLETE']);

export function getAllowedRoles(user) {
	const claims = user?.user_roles ?? user?.userRoles ?? user?.roles ?? user?.role ?? [];
	const values = Array.isArray(claims) ? claims : typeof claims === 'string' ? claims.split(/[,\s]+/) : [];

	return [...new Set(values.map((role) => String(role).trim().toUpperCase()).filter((role) => ALLOWED_ROLES.has(role)))];
}
