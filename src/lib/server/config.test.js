import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BACKEND_URL, getBackendUrl } from './config.js';

describe('config test suite', () => {
	test('returns DEFAULT_BACKEND_URL when no environment variable is provided', () => {
		const url = getBackendUrl({});
		assert.equal(url, DEFAULT_BACKEND_URL);
	});

	test('prefers customEnv.API_BASE_URL when present', () => {
		const custom = { API_BASE_URL: 'https://api.tricoach.example.com/' };
		const url = getBackendUrl(custom);
		assert.equal(url, 'https://api.tricoach.example.com');
	});

	test('uses customEnv.PUBLIC_API_BASE_URL if API_BASE_URL is missing', () => {
		const custom = { PUBLIC_API_BASE_URL: 'https://public-api.tricoach.example.com///' };
		const url = getBackendUrl(custom);
		assert.equal(url, 'https://public-api.tricoach.example.com');
	});

	test('strips trailing slashes correctly', () => {
		assert.equal(getBackendUrl({ API_BASE_URL: 'http://localhost:8080/' }), 'http://localhost:8080');
		assert.equal(getBackendUrl({ API_BASE_URL: 'http://localhost:8080///' }), 'http://localhost:8080');
	});

	test('DEFAULT_BACKEND_URL is pointing to Azure HTTPS domain', () => {
		assert.ok(DEFAULT_BACKEND_URL.startsWith('https://'));
		assert.ok(DEFAULT_BACKEND_URL.includes('azurewebsites.net'));
	});
});
