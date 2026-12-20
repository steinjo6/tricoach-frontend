// Mock für das SvelteKit-Modul in Komponententests (Server-Rendering)
export const page = { url: new URL('http://localhost/dashboard'), data: {}, form: null };
export function setPageUrl(href) {
	page.url = new URL(href, 'http://localhost');
}
