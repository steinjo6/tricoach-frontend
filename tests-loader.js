import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile, compileModule } from 'svelte/compiler';

/**
 * Custom node loader to mock SvelteKit virtual modules in node --test
 * und um Svelte-Komponenten (`.svelte`, `.svelte.js`) für Server-Rendering-Tests zu kompilieren.
 */
const MOCKS = {
	'$env/dynamic/public': './tests/mocks/env-dynamic.js',
	'$env/dynamic/private': './tests/mocks/env-dynamic.js',
	'$app/env/public': './tests/mocks/env-dynamic.js',
	'$app/env/private': './tests/mocks/app-env-private.js',
	'@sveltejs/kit': './tests/mocks/sveltejs-kit.js',
	'$app/forms': './tests/mocks/app-forms.js',
	'$app/navigation': './tests/mocks/app-navigation.js',
	'$app/state': './tests/mocks/app-state.js'
};

export async function resolve(specifier, context, nextResolve) {
	if (MOCKS[specifier]) {
		return { shortCircuit: true, url: new URL(MOCKS[specifier], import.meta.url).href };
	}

	return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
	if (url.startsWith('file:') && url.endsWith('.svelte')) {
		const filename = fileURLToPath(url);
		const source = await readFile(filename, 'utf8');
		const { js } = compile(source, { filename, generate: 'server', runes: true, css: 'external' });
		return { format: 'module', shortCircuit: true, source: js.code };
	}
	if (url.startsWith('file:') && url.endsWith('.svelte.js')) {
		const filename = fileURLToPath(url);
		const source = await readFile(filename, 'utf8');
		const { js } = compileModule(source, { filename, generate: 'server' });
		return { format: 'module', shortCircuit: true, source: js.code };
	}
	return nextLoad(url, context);
}