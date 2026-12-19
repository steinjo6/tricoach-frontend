import { test as base, expect } from '@playwright/test';

export const mockApiUrl = 'http://127.0.0.1:4010';

export const test = base.extend({
	page: async ({ page }, use, testInfo) => {
		const browserEvents = [];
		page.on('console', (message) => {
			if (message.type() === 'error') browserEvents.push(`console error: ${message.text()}`);
		});
		page.on('requestfailed', (request) => {
			browserEvents.push(`request failed: ${request.method()} ${request.url()} (${request.failure()?.errorText || 'unknown'})`);
		});
		page.on('response', (response) => {
			if (response.status() >= 400) {
				browserEvents.push(`HTTP ${response.status()}: ${response.request().method()} ${response.url()}`);
			}
		});

		await use(page);

		if (testInfo.status !== testInfo.expectedStatus) {
			await testInfo.attach('browser-console-network.log', {
				body: browserEvents.join('\n') || 'No browser console or failed-network events were recorded.',
				contentType: 'text/plain'
			});
			try {
				const response = await fetch(`${mockApiUrl}/__logs`);
				await testInfo.attach('mock-backend-network.log', {
					body: await response.text(),
					contentType: 'application/json'
				});
			} catch (error) {
				await testInfo.attach('mock-backend-network.log', {
					body: `Could not read mock API logs: ${error.message}`,
					contentType: 'text/plain'
				});
			}
		}
	}
});

export { expect };
