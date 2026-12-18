/**
 * Custom node loader to mock SvelteKit virtual modules in node --test
 */
export async function resolve(specifier, context, nextResolve) {
	if (specifier === '$env/dynamic/public' || specifier === '$env/dynamic/private') {
		return {
			shortCircuit: true,
			url: new URL('./tests/mocks/env-dynamic.js', import.meta.url).href
		};
	}

	if (specifier === '$app/env/private') {
		return {
			shortCircuit: true,
			url: new URL('./tests/mocks/app-env-private.js', import.meta.url).href
		};
	}

	if (specifier === '@sveltejs/kit') {
		return {
			shortCircuit: true,
			url: new URL('./tests/mocks/sveltejs-kit.js', import.meta.url).href
		};
	}

	return nextResolve(specifier, context);
}
