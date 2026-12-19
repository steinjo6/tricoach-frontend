import { fail, redirect } from '@sveltejs/kit';
import auth from '#lib/server/auth.service.js';

export const actions = {
  signup: async ({ request, cookies }) => {
    const data = await request.formData();
    const email = data.get('email');
    const password = data.get('password');
    const firstName = data.get('firstName');
    const lastName = data.get('lastName');
    const role = data.get('role')?.toString().toUpperCase();

    if (role !== 'COACH' && role !== 'ATHLETE') {
      return fail(400, { error: 'Bitte wähle Coach oder Athlete als Rolle.' });
    }

    try {
      await auth.signup(email, password, firstName, lastName, role, cookies);
    } catch (error) {
      console.error('Signup failed:', error?.status || 'authentication or registration error');
      return fail(error?.status || 400, {
        error: error?.publicMessage
          ? error.message
          : 'Registrierung fehlgeschlagen. Bitte prüfe deine Angaben und versuche es erneut.'
      });
    }
    
    // If we get here, signup was successful - redirect
    redirect(303, '/');
  }
};
