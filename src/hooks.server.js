import { redirect } from '@sveltejs/kit';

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

    // Protect authenticated and coach-only routes against direct URL access
    if (event.url.pathname.startsWith('/athletes')) {
        if (!event.locals.isAuthenticated) {
            throw redirect(303, '/login');
        }
        if (!event.locals.isCoach) {
            throw redirect(303, '/dashboard');
        }
    }

    if (event.url.pathname.startsWith('/races')) {
        if (!event.locals.isAuthenticated) {
            throw redirect(303, '/login');
        }
    }

    // Handle preflight requests if needed for API calls
    if (event.request.method === 'OPTIONS') {
        return new Response(null, {
            status: 200,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            },
        });
    }

    return resolve(event);
}