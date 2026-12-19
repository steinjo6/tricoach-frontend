import { getAllowedRoles } from '#lib/roles.js';

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Liefert Vor- und Nachname getrennt. Fällt auf den kombinierten `name`-Claim zurück,
 * sofern dieser keine E-Mail-Adresse ist.
 * @returns {{ firstName: string, lastName: string }}
 */
export function resolveNameParts(user) {
	let firstName = clean(user?.given_name);
	let lastName = clean(user?.family_name);

	const fullName = clean(user?.name);
	if (!firstName && !lastName && fullName && !fullName.includes('@') && fullName !== clean(user?.email)) {
		const [first, ...rest] = fullName.split(/\s+/);
		firstName = first;
		lastName = rest.join(' ');
	}
	return { firstName, lastName };
}

export function getDisplayName(user, fallback = 'Konto') {
	const { firstName, lastName } = resolveNameParts(user);
	return [firstName, lastName].filter(Boolean).join(' ') || clean(user?.nickname) || clean(user?.email) || fallback;
}

export function getInitials(user) {
	const { firstName, lastName } = resolveNameParts(user);
	const letters = [firstName, lastName].filter(Boolean).map((part) => part[0]);
	const initials = (letters.length ? letters : [clean(user?.email)[0] || '?']).join('');
	return initials.toUpperCase().slice(0, 2);
}

export function roleLabel(role) {
	return role === 'COACH' ? 'Coach' : role === 'ATHLETE' ? 'Athlet' : role;
}

export function getRoleLabels(user) {
	return getAllowedRoles(user).map(roleLabel);
}

/**
 * Demo-/Prüfungs-Accounts: explizites `demo`-Flag, Namensbestandteil `demo` in der E-Mail
 * oder reservierte Test-Domains.
 */
export function isDemoAccount(user) {
	if (user?.demo === true || user?.['https://tricoach/demo'] === true) return true;
	const email = clean(user?.email).toLowerCase();
	return /(^|[._+-])demo([._+@-]|$)/.test(email) || /@example\.(test|com|org)$/.test(email);
}
