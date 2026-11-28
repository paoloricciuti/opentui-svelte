// Registers the Svelte hooks with Node:
//
//   node --experimental-ffi --import opentui-svelte/register app.js
//
// The `compilerOptions` of the project's `svelte.config.js` are used.
import { resolve_options } from './compile.js';
import { register } from './node-hooks.js';

const key = Symbol.for('opentui-svelte.register');

if (!(/** @type {any} */ (globalThis)[key])) {
	/** @type {any} */ (globalThis)[key] = true;
	register(await resolve_options());
}
