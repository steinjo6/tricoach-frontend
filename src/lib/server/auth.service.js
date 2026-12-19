import axios from "axios";
import { extractApiErrorMessage, getApiBaseUrl } from '#lib/server/api.js';
// Load environment variables from .env file for local development
import { AUTH0_DOMAIN } from '$app/env/private';
import { AUTH0_CLIENT_ID } from '$app/env/private';

// Auth0 signup endpoint documentation: see https://auth0.com/docs/libraries/custom-signup#using-the-api
async function signup(
  email,
  password,
  firstName = null,
  lastName = null,
  role,
  cookies
) {
  if (!['COACH', 'ATHLETE'].includes(String(role).toUpperCase())) {
    throw Object.assign(new Error('Bitte wähle Coach oder Athlete als Rolle.'), {
      status: 400,
      publicMessage: true
    });
  }

  const givenName = String(firstName ?? '').trim();
  const familyName = String(lastName ?? '').trim();
  if (!givenName || !familyName) {
    throw Object.assign(new Error('Bitte Vorname und Nachname angeben.'), {
      status: 400,
      publicMessage: true
    });
  }

  var options = {
    method: "post",
    url: `https://${AUTH0_DOMAIN}/dbconnections/signup`,
    data: {
      client_id: AUTH0_CLIENT_ID,
      email: email,
      password: password,
      connection: "Username-Password-Authentication",
      given_name: givenName,
      family_name: familyName,
      name: `${givenName} ${familyName}`,
      // you can set any of these properties as well if needed
      // username: "johndoe", // if not provided, email will be used as username for login. if provided, username has to be validated (must not already exist)
      // given_name: "John",
      // family_name: "Doe",
      // nickname: "Johnny", // if not provided, the part before the @ of the e-mail address will be used
      // name: "John Doe",
      // picture: "http://example.org/jdoe.png",
    },
  };

  try {
    await (auth.httpClient || axios)(options);
    
    await login(email, password, cookies);
    const response = await auth.apiFetch(`${getApiBaseUrl()}/api/user/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cookies.get('jwt_token')}`
      },
      body: JSON.stringify({ role: String(role).toUpperCase(), name: `${givenName} ${familyName}` })
    });

    if (!response.ok) {
      throw Object.assign(
        new Error(await extractApiErrorMessage(response, 'Registrierung konnte nicht abgeschlossen werden')),
        { status: response.status, publicMessage: true }
      );
    }

    return { success: true };
  } catch (error) {
    throw error;
  }
}

async function login(username, password, cookies) {
  var options = {
    method: "post",
    url: `https://${AUTH0_DOMAIN}/oauth/token`,
    data: {
      grant_type: "password",
      username: username,
      password: password,
      audience: `https://${AUTH0_DOMAIN}/api/v2/`,
      scope: "openid profile email",
      client_id: AUTH0_CLIENT_ID,
    },
  };

  try {
    const response = await (auth.httpClient || axios)(options);
    const { id_token, access_token } = response.data;

    // Get user info and set cookies
    const userInfo = await getUserInfo(access_token);
    
    // Set cookies via SvelteKit cookies API
    cookies.set('jwt_token', id_token, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production'
    });
    
    cookies.set('user_info', JSON.stringify(userInfo), {
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production'
    });
    
    return { success: true };
  } catch (error) {
    throw error;
  }
}

async function getUserInfo(access_token) {
  var options = {
    method: "get",
    url: `https://${AUTH0_DOMAIN}/oauth/userinfo`,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + access_token,
    },
  };

  try {
    const response = await (auth.httpClient || axios)(options);
    return response.data;
  } catch (error) {
    throw error;
  }
}

const auth = {
  signup,
  login,
  httpClient: axios,
  apiFetch: (...args) => globalThis.fetch(...args),
};

export default auth;
