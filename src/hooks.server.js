import { json, redirect } from '@sveltejs/kit';
import { getApiBaseUrl } from '#lib/server/api.js';
import { getAllowedRoles } from '#lib/roles.js';
import { fetchWithTimeout, isDocumentRequest } from '#lib/server/http.js';
import { LOGIN_EXPIRED_URL, SESSION_EXPIRED_HEADER } from '#lib/http-client.js';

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
            console.warn('[AUTH] Ignoring malformed user info cookie.');
            event.locals.user = {};
        }
    } else {
        // No user info cookie means user is not logged in
        event.locals.user = {};
    }

    event.locals.isAuthenticated = Boolean(jwt_token);

    let roles = getAllowedRoles(event.locals.user);
    if (event.locals.isAuthenticated && roles.length === 0) {
        try {
            const response = await event.fetch(`${getApiBaseUrl()}/api/user/me`, {
                headers: { Authorization: `Bearer ${jwt_token}` }
            });
            if (response.ok) {
                const backendUser = await response.json();
                roles = getAllowedRoles(backendUser);
                event.locals.user = { ...event.locals.user, ...backendUser, user_roles: roles };
            } else {
                console.warn(`[AUTH] Role fallback failed with status ${response.status}.`);
            }
        } catch (error) {
            console.warn('[AUTH] Role fallback request failed:', error?.message || 'Backend unavailable.');
        }
    }

    event.locals.roles = roles;
    event.locals.isAdmin = false;
    event.locals.isCoach = roles.includes('COACH');
    event.locals.isAthlete = roles.includes('ATHLETE');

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

    const response = await resolve(event);

    // Das Backend hat das Token abgelehnt (z. B. nach Inaktivität): Sitzung beenden und zum Re-Login leiten
    if (event.locals.sessionExpired) {
        event.cookies.delete('jwt_token', { path: '/' });
        event.cookies.delete('user_info', { path: '/' });
        if (isDocumentRequest(event)) {
            return new Response(null, { status: 303, headers: { location: LOGIN_EXPIRED_URL } });
        }
        response.headers.set(SESSION_EXPIRED_HEADER, '1');
    }

    return response;
}

/** Alle Backend-Aufrufe mit Timeout; ein 401 trotz vorhandenem Token markiert die Sitzung als abgelaufen. */
export async function handleFetch({ event, request, fetch }) {
    const isBackend = new URL(request.url).origin === new URL(getApiBaseUrl()).origin;
    if (!isBackend) return fetch(request);

    const response = await fetchWithTimeout(fetch, request);
    if (response.status === 401 && event.locals.jwt_token) event.locals.sessionExpired = true;
    return response;
}