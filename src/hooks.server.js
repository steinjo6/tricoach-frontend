import { json, redirect } from '@sveltejs/kit';

// '/logout' stays public so stale cookies can always be cleared
const PUBLIC_ROUTES = ['/', '/login', '/signup', '/logout'];

export async function handle({ event, resolve }) {
    // Get JWT token and user info from cookies
    const jwt_token = event.cookies.get('jwt_token');
    const userInfoCookie = event.cookies.get('user_info');

    // Add the token to the event locals so it's available in load functions
    event.locals.jwt_token = jwt_token;

    // Get user info from cookie (always set on login alongside JWT)
    if (userInfoCookie) {
        try {
            event.locals.user = JSON.parse(userInfoCookie);
        } catch (error) {
            console.error('Failed to parse user info cookie:', error);
            event.locals.user = {};
        }
    } else {
        // No user info cookie means user is not logged in
        event.locals.user = {};
    }

    // isAuthenticated: we assume that users are authenticated if the property "user.name" exists
    if (jwt_token && event.locals.user && event.locals.user.name) {
        event.locals.isAuthenticated = true;
    } else {
        event.locals.isAuthenticated = false;
    }

    // Normalize user roles and derive capability flags
    const rawRoles =
        event.locals.isAuthenticated && Array.isArray(event.locals.user?.user_roles)
            ? event.locals.user.user_roles.map((role) => String(role).toLowerCase())
            : [];

    const isAdmin = rawRoles.includes('admin');
    const isCoach = rawRoles.includes('coach') || isAdmin;
    const isAthlete = rawRoles.includes('athlete') || isCoach;

    event.locals.roles = rawRoles;
    event.locals.isAdmin = isAdmin;
    event.locals.isCoach = isCoach;
    event.locals.isAthlete = isAthlete;

    // Global login guard: everything except the public routes requires authentication
    const { pathname } = event.url;
    const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname === route || pathname === `${route}/`);

    if (!isPublicRoute && !event.locals.isAuthenticated) {
        // JSON clients (e.g. chat fetch) get a 401 instead of an HTML redirect
        if (
            event.request.method !== 'GET' &&
            event.request.headers.get('content-type')?.includes('application/json')
        ) {
            return json({ message: 'Nicht angemeldet. Bitte erneut einloggen.' }, { status: 401 });
        }
        throw redirect(303, '/login');
    }

    // Coach-only routes
    if (pathname.startsWith('/athletes') && !event.locals.isCoach) {
        throw redirect(303, '/dashboard');
    }

    return resolve(event);
}