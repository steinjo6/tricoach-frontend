import { fail, redirect } from '@sveltejs/kit';
import auth from '#lib/server/auth.service.js';

export const actions = {
  signup: async ({ request, cookies }) => {
    const data = await request.formData();
    const email = data.get('email')?.toString().trim() || '';
    const password = data.get('password')?.toString() || '';
    const firstName = data.get('firstName')?.toString().trim() || '';
    const lastName = data.get('lastName')?.toString().trim() || '';
    const role = data.get('role')?.toString().toUpperCase();
    const values = { email, firstName, lastName, role: role || '' };

    if (role !== 'COACH' && role !== 'ATHLETE') {
      return fail(400, { error: 'Bitte wähle Coach oder Athlete als Rolle.', values });
    }

    const fieldErrors = {};
    if (!firstName) fieldErrors.firstName = 'Bitte Vorname angeben.';
    if (!lastName) fieldErrors.lastName = 'Bitte Nachname angeben.';
    if (!email) fieldErrors.email = 'Bitte E-Mail angeben.';
    if (!password) fieldErrors.password = 'Bitte Passwort angeben.';
    if (Object.keys(fieldErrors).length > 0) {
      return fail(400, {
        error: 'Bitte alle Pflichtfelder ausfüllen (Vorname, Nachname, E-Mail, Passwort).',
        fieldErrors,
        values
      });
    }

    try {
      await auth.signup(email, password, firstName, lastName, role, cookies);
    } catch (error) {
      console.error('Signup failed:', error?.status || 'authentication or registration error');
      return fail(error?.status || 400, {
        error: error?.publicMessage
          ? error.message
          : 'Registrierung fehlgeschlagen. Bitte prüfe deine Angaben und versuche es erneut.',
        values
      });
    }

    // If we get here, signup was successful - redirect
    redirect(303, '/');
  }
};
