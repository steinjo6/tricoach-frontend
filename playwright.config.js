import { defineConfig } from '@playwright/test';

const appUrl = 'http://127.0.0.1:4173';
const mockApiUrl = 'http://127.0.0.1:4010';

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: false,
	workers: 1,
	reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
	outputDir: 'test-results',
	use: {
		baseURL: appUrl,
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
		video: 'retain-on-failure'
	},
	webServer: [
		{
			command: 'node tests/e2e/mock-backend.js',
			url: `${mockApiUrl}/health`,
			timeout: 30_000,
			reuseExistingServer: false
		},
		{
			command: 'npm run dev -- --host 127.0.0.1 --port 4173',
			url: appUrl,
			timeout: 180_000,
			reuseExistingServer: false,
			env: { API_BASE_URL: mockApiUrl }
		}
	]
});
