import { fail, redirect } from '@sveltejs/kit';
import auth from '#lib/server/auth.service.js';

export const actions = {
  default: async ({ request, cookies }) => {
    const data = await request.formData();
    const email = data.get('email');
    const password = data.get('password');

    try {
      // Call the auth.js login function - it handles cookie setting
      await auth.login(email, password, cookies);
    } catch (error) {
      console.error('Login error:', error?.message || 'Authentication failed');
      return fail(400, {
        error: 'Anmeldung fehlgeschlagen. Bitte prüfe E-Mail und Passwort.'
      });
    }
    
    // After a successful login POST, go straight to the dashboard (no separate welcome page)
    redirect(303, '/dashboard');
  }
};
