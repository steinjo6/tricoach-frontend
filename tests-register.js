import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

register(new URL('./tests-loader.js', import.meta.url).href, pathToFileURL('./'));
